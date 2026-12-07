// 2car: Web Push for new chat messages.
//
// Called by a Supabase Database Webhook on INSERT into public.messages.
// Sends a push to every browser the recipient turned alerts on in (public.push_subscriptions)
// and removes subscriptions the push service says are gone.
//
// Secrets (Edge Functions > Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, WEBHOOK_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
// Setup steps: see README.md, "แจ้งเตือนแชท (Web Push)".

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type MessageRow = { id: number; conversation_id: string; sender_id: string; body: string; kind?: string };
type WebhookPayload = { type: string; table: string; record: MessageRow | null };

const env = (k: string) => Deno.env.get(k) ?? "";

webpush.setVapidDetails(env("VAPID_SUBJECT"), env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));

const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});

function preview(body: string, max = 120) {
  const one = body.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

Deno.serve(async (req) => {
  // Only the database webhook knows this secret (sent as a custom HTTP header).
  if (!env("WEBHOOK_SECRET") || req.headers.get("x-webhook-secret") !== env("WEBHOOK_SECRET")) {
    return new Response("forbidden", { status: 403 });
  }

  const payload = (await req.json().catch(() => null)) as WebhookPayload | null;
  const m = payload?.record;
  if (payload?.type !== "INSERT" || payload.table !== "messages" || !m) {
    return Response.json({ skipped: "not a new message" });
  }

  const { data: c } = await admin
    .from("conversations")
    .select("buyer_id, seller_id, blocked_by, car_title")
    .eq("id", m.conversation_id)
    .maybeSingle();
  if (!c || c.blocked_by) return Response.json({ skipped: "no chat or blocked" });

  // Appointment reminders (0011) go to both people; everything else to the other side.
  const reminder = m.kind === "reminder";
  const recipients = reminder ? [c.buyer_id, c.seller_id] : [m.sender_id === c.buyer_id ? c.seller_id : c.buyer_id];
  const [{ data: sender }, { data: subs }] = await Promise.all([
    admin.from("profiles").select("display_name").eq("id", m.sender_id).maybeSingle(),
    admin.from("push_subscriptions").select("endpoint, p256dh, auth").in("user_id", recipients),
  ]);
  if (!subs?.length) return Response.json({ sent: 0 });

  const name = sender?.display_name?.trim() || "ผู้ใช้ 2car";
  const title = reminder
    ? "เตือนนัดดูรถ"
    : m.kind === "offer"
      ? `${name} เสนอราคา`
      : m.kind === "appointment"
        ? `${name} ขอนัดดูรถ`
        : `ข้อความใหม่จาก ${name}`;
  const notification = JSON.stringify({
    title,
    body: `${preview(m.body)}\n${c.car_title}`,
    url: `/messages/${m.conversation_id}`,
    tag: `chat-${m.conversation_id}`,
  });

  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          notification,
          { TTL: 60 * 60 * 24, urgency: "high" },
        );
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.endpoint);
        else console.error("push failed", status, (e as Error).message);
      }
    }),
  );
  if (gone.length) await admin.from("push_subscriptions").delete().in("endpoint", gone);

  return Response.json({ sent, removed: gone.length });
});
