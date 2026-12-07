// 2car: Web Push for listings — new cars that match a saved search, and price drops on favorites.
//
// Called by a Supabase Database Webhook on INSERT into public.car_alerts (filled by the
// cars_queue_alert trigger from 0010_car_alerts.sql). Each person gets one alert per event
// (public.push_log) and at most MAX_NEW_PER_DAY new-car alerts a day.
//
// Secrets: the same as push-new-message (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT,
// WEBHOOK_SECRET). Setup steps: README.md, "แจ้งเตือนแชท (Web Push)".
//
// The saved-search matching below mirrors listCars() in src/lib/cars.ts: keep them in step.

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type AlertRow = { id: number; car_id: string; kind: "listed" | "price_drop"; old_price: number | null; new_price: number };
type WebhookPayload = { type: string; table: string; record: AlertRow | null };

type Car = {
  id: string;
  seller_id: string;
  model: string;
  sub_model: string | null;
  year: number;
  price: number;
  transmission: string;
  fuel: string;
  body_type: string;
  province: string;
  status: string;
  hidden_at: string | null;
  brands: { name: string; slug: string } | null;
  seller: { verified_at: string | null } | null;
};

type Push = { title: string; body: string; url: string; tag: string };

const MAX_NEW_PER_DAY = 10;
const env = (k: string) => Deno.env.get(k) ?? "";

webpush.setVapidDetails(env("VAPID_SUBJECT"), env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));

const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});

const baht = (n: number) => `฿${n.toLocaleString("en-US")}`;
const carTitle = (c: Car) => [c.brands?.name, c.model, c.sub_model, c.year].filter(Boolean).join(" ");

/** Does a stored /cars query string (see src/lib/saved-searches.ts) match this car? */
function matches(query: string, car: Car) {
  const sp = new URLSearchParams(query);
  const str = (k: string) => sp.get(k)?.trim() || undefined;
  const num = (k: string) => {
    const n = Number(str(k));
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const brand = str("brand");
  if (brand && car.brands?.slug !== brand) return false;
  const q = str("q")?.replace(/[%,()]/g, " ").trim().toLowerCase();
  if (q && !car.model.toLowerCase().includes(q) && !(car.sub_model ?? "").toLowerCase().includes(q)) return false;
  const minPrice = num("minPrice");
  if (minPrice && car.price < minPrice) return false;
  const maxPrice = num("maxPrice");
  if (maxPrice && car.price > maxPrice) return false;
  const minYear = num("minYear");
  if (minYear && car.year < minYear) return false;
  const maxYear = num("maxYear");
  if (maxYear && car.year > maxYear) return false;
  const transmission = str("transmission");
  if (transmission && car.transmission !== transmission) return false;
  const fuel = str("fuel");
  if (fuel && car.fuel !== fuel) return false;
  const body = str("body");
  if (body && car.body_type !== body) return false;
  const province = str("province");
  if (province && car.province !== province) return false;
  if (str("verified") === "1" && !car.seller?.verified_at) return false;
  return true;
}

/** Everyone in `users` who has push turned on in at least one browser. */
async function withSubscriptions(users: string[]) {
  if (!users.length) return new Set<string>();
  const { data } = await admin.from("push_subscriptions").select("user_id").in("user_id", users);
  return new Set((data ?? []).map((r) => r.user_id as string));
}

/** Records the alerts; returns only the people who had not had this one yet. */
async function claim(users: string[], key: string) {
  if (!users.length) return [];
  const { data, error } = await admin
    .from("push_log")
    .upsert(
      users.map((user_id) => ({ user_id, key })),
      { onConflict: "user_id,key", ignoreDuplicates: true },
    )
    .select("user_id");
  if (error) throw error;
  return (data ?? []).map((r) => r.user_id as string);
}

async function send(pushes: Map<string, Push>) {
  if (!pushes.size) return { sent: 0, removed: 0 };
  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("user_id, endpoint, p256dh, auth")
    .in("user_id", [...pushes.keys()]);

  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(pushes.get(s.user_id)),
          { TTL: 60 * 60 * 24 },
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
  return { sent, removed: gone.length };
}

async function listed(car: Car) {
  // Every saved search with alerts on (paged: PostgREST returns 1000 rows at most).
  const searches: { user_id: string; name: string; query: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("saved_searches")
      .select("user_id, name, query")
      .eq("notify", true)
      .neq("user_id", car.seller_id)
      .range(from, from + 999);
    if (error) throw error;
    searches.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }

  const firstMatch = new Map<string, string>();
  for (const s of searches) if (!firstMatch.has(s.user_id) && matches(s.query, car)) firstMatch.set(s.user_id, s.name);

  const reachable = await withSubscriptions([...firstMatch.keys()]);
  let users = [...reachable];

  // Daily cap on new-car alerts per person.
  if (users.length) {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { data: recent } = await admin
      .from("push_log")
      .select("user_id")
      .in("user_id", users)
      .like("key", "listed:%")
      .gte("sent_at", since);
    const counts = new Map<string, number>();
    for (const r of recent ?? []) counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
    users = users.filter((u) => (counts.get(u) ?? 0) < MAX_NEW_PER_DAY);
  }

  const fresh = await claim(users, `listed:${car.id}`);
  const body = `${carTitle(car)} · ${baht(car.price)} · ${car.province}`;
  return send(
    new Map(
      fresh.map((u) => [
        u,
        { title: `รถใหม่ตรงกับ “${firstMatch.get(u)}”`, body, url: `/cars/${car.id}`, tag: `car-${car.id}` },
      ]),
    ),
  );
}

async function priceDrop(car: Car, oldPrice: number) {
  const { data: favs } = await admin.from("favorites").select("user_id").eq("car_id", car.id).neq("user_id", car.seller_id);
  const fans = (favs ?? []).map((f) => f.user_id as string);
  if (!fans.length) return { sent: 0, removed: 0 };

  const { data: wanting } = await admin.from("profiles").select("id").in("id", fans).eq("notify_price_drops", true);
  const reachable = await withSubscriptions((wanting ?? []).map((p) => p.id as string));
  const fresh = await claim([...reachable], `drop:${car.id}:${car.price}`);
  const push: Push = {
    title: "รถที่คุณชอบลดราคา",
    body: `${carTitle(car)} ลดเหลือ ${baht(car.price)} (จาก ${baht(oldPrice)})`,
    url: `/cars/${car.id}`,
    tag: `car-${car.id}`,
  };
  return send(new Map(fresh.map((u) => [u, push])));
}

Deno.serve(async (req) => {
  if (!env("WEBHOOK_SECRET") || req.headers.get("x-webhook-secret") !== env("WEBHOOK_SECRET")) {
    return new Response("forbidden", { status: 403 });
  }

  const payload = (await req.json().catch(() => null)) as WebhookPayload | null;
  const a = payload?.record;
  if (payload?.type !== "INSERT" || payload.table !== "car_alerts" || !a) {
    return Response.json({ skipped: "not a car alert" });
  }

  const { data } = await admin
    .from("cars")
    .select(
      "id, seller_id, model, sub_model, year, price, transmission, fuel, body_type, province, status, hidden_at, brands(name, slug), seller:profiles!cars_seller_id_fkey(verified_at, banned_at)",
    )
    .eq("id", a.car_id)
    .maybeSingle();
  const car = data as (Car & { seller: { verified_at: string | null; banned_at: string | null } | null }) | null;

  // The listing may have changed again before this ran: only alert about what is true now.
  if (!car || car.hidden_at || car.seller?.banned_at) return Response.json({ skipped: "not visible" });

  let result;
  if (a.kind === "listed") {
    if (car.status !== "active") return Response.json({ skipped: "not active" });
    result = await listed(car);
  } else {
    if (!["active", "reserved"].includes(car.status) || a.old_price == null || car.price >= a.old_price) {
      return Response.json({ skipped: "price not lower" });
    }
    result = await priceDrop(car, a.old_price);
  }

  // Keep the queue short.
  await admin.from("car_alerts").delete().lt("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString());
  return Response.json(result);
});
