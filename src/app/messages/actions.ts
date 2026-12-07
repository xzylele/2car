"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { CHAT_REPORT_REASONS, type ChatReportReason } from "@/lib/chat";
import { createClient } from "@/lib/supabase/server";

/** Opens (or reuses) the chat with the seller of a listing, then goes there. */
export async function startChat(carId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(carId)) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/cars/${carId}`)}`);

  const { data, error } = await supabase.rpc("start_conversation", { p_car_id: carId });
  if (error || !data) {
    const reason = error?.message.includes("own") ? "own" : error?.message.includes("banned") ? "banned" : "failed";
    redirect(`/cars/${carId}?chat=${reason}`);
  }
  redirect(`/messages/${data as string}`);
}

export async function setChatBlocked(conversationId: string, blocked: boolean) {
  const supabase = await createClient();
  await supabase.rpc("set_conversation_blocked", { p_conversation: conversationId, p_blocked: blocked });
  refresh();
}

export type ChatReportResult = { ok: true } | { ok: false; error: "duplicate" | "invalid" | "failed" };

/** Reports the other person in a chat to the admins. */
export async function reportChat(
  conversationId: string,
  reason: ChatReportReason,
  details: string,
): Promise<ChatReportResult> {
  const text = details.trim().slice(0, 1000);
  if (!/^[0-9a-f-]{36}$/i.test(conversationId) || !CHAT_REPORT_REASONS.includes(reason)) {
    return { ok: false, error: "invalid" };
  }
  if (reason === "other" && !text) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "invalid" };

  const { data: c } = await supabase
    .from("conversations")
    .select("buyer_id, seller_id")
    .eq("id", conversationId)
    .maybeSingle();
  if (!c || (c.buyer_id !== user.id && c.seller_id !== user.id)) return { ok: false, error: "invalid" };

  const { error } = await supabase.from("chat_reports").insert({
    conversation_id: conversationId,
    reporter_id: user.id,
    reported_id: c.buyer_id === user.id ? c.seller_id : c.buyer_id,
    reason,
    details: text || null,
  });
  if (error) return { ok: false, error: error.code === "23505" ? "duplicate" : "failed" };
  return { ok: true };
}
