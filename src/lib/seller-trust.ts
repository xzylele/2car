import { createClient } from "@supabase/supabase-js";
import { isDemoMode } from "./cars";
import { supabaseAnonKey, supabaseUrl } from "./supabase/env";

export type SellerTrust = {
  member_since: string;
  verified_at: string | null;
  sold_count: number;
  live_count: number;
  /** Reports on this seller's listings that an admin upheld. */
  upheld_reports: number;
  /** Chats started with this seller in the last 90 days (0009+). */
  chat_count?: number;
  /** Percent of those chats the seller answered; null with fewer than 3 chats. */
  reply_rate?: number | null;
  /** Median minutes to the seller's first reply; null when unknown. */
  reply_minutes?: number | null;
};

/** "ภายใน 15 นาที" / "ภายใน 2 ชั่วโมง" / "ภายใน 1 วัน" */
export function replyWithin(minutes: number) {
  if (minutes <= 5) return "ภายในไม่กี่นาที";
  if (minutes < 60) return `ภายใน ${Math.ceil(minutes / 5) * 5} นาที`;
  if (minutes < 24 * 60) return `ภายใน ${Math.ceil(minutes / 60)} ชั่วโมง`;
  return `ภายใน ${Math.ceil(minutes / (24 * 60))} วัน`;
}

/** Answers most chats, usually within an hour. */
export function isFastReplier(t: Pick<SellerTrust, "reply_rate" | "reply_minutes">) {
  return t.reply_rate != null && t.reply_minutes != null && t.reply_rate >= 80 && t.reply_minutes <= 60;
}

/** Public trust numbers for one seller, or null (unknown, banned, or 0007 not run yet). */
export async function getSellerTrust(sellerId: string): Promise<SellerTrust | null> {
  if (isDemoMode || !/^[0-9a-f-]{36}$/i.test(sellerId)) return null;
  const supabase = createClient(supabaseUrl!, supabaseAnonKey!, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("seller_trust", { p_seller: sellerId });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return data[0] as SellerTrust;
}

export const monthYear = new Intl.DateTimeFormat("th-TH", { month: "short", year: "numeric" });
