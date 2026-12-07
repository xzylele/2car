"use server";

import { createClient as createPublicClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { REPORT_REASONS, type ReportReason } from "@/lib/reports";

export type ReportResult = { ok: true } | { ok: false; error: "login" | "own" | "duplicate" | "invalid" | "failed" };

export async function reportCar(carId: string, reason: ReportReason, details: string): Promise<ReportResult> {
  if (!/^[0-9a-f-]{36}$/i.test(carId) || !REPORT_REASONS.includes(reason)) return { ok: false, error: "invalid" };
  const text = details.trim().slice(0, 1000);
  if (reason === "other" && !text) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "login" };

  const { data: car } = await supabase.from("cars").select("seller_id").eq("id", carId).maybeSingle();
  if (!car) return { ok: false, error: "invalid" };
  if (car.seller_id === user.id) return { ok: false, error: "own" };

  const { error } = await supabase
    .from("reports")
    .insert({ car_id: carId, reporter_id: user.id, reason, details: text || null });
  if (error) return { ok: false, error: error.code === "23505" ? "duplicate" : "failed" };
  return { ok: true };
}

/** Counts a phone / LINE button click for the seller's dashboard. Never throws. */
export async function trackContact(carId: string, kind: "phone" | "line") {
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(carId) || (kind !== "phone" && kind !== "line")) return;
  try {
    const supabase = createPublicClient(supabaseUrl!, supabaseAnonKey!, { auth: { persistSession: false } });
    await supabase.rpc("track_car_contact", { p_car_id: carId, p_kind: kind });
  } catch {
    // Stats are best-effort.
  }
}
