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
};

/** Public trust numbers for one seller, or null (unknown, banned, or 0007 not run yet). */
export async function getSellerTrust(sellerId: string): Promise<SellerTrust | null> {
  if (isDemoMode || !/^[0-9a-f-]{36}$/i.test(sellerId)) return null;
  const supabase = createClient(supabaseUrl!, supabaseAnonKey!, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("seller_trust", { p_seller: sellerId });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return data[0] as SellerTrust;
}

export const monthYear = new Intl.DateTimeFormat("th-TH", { month: "short", year: "numeric" });
