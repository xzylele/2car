"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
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
