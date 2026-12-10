"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";

/** Removes one of my notifications, or all of them when id is null. */
export async function deleteNotifications(id: number | null) {
  const { supabase, user } = await requireUser("/notifications");
  let query = supabase.from("notifications").delete().eq("user_id", user.id);
  if (id !== null) query = query.eq("id", id);
  await query;
  refresh();
}
