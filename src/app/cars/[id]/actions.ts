"use server";

import { createClient as createPublicClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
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

// ---------------------------------------------------------------------------
// Auctions (0025_auctions.sql)
// ---------------------------------------------------------------------------
export type BidResult = { ok: true } | { ok: false; error: string };

const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

export async function placeBid(auctionId: string, amount: number): Promise<BidResult> {
  if (!isId(auctionId) || !Number.isFinite(amount)) return { ok: false, error: "ราคาไม่ถูกต้อง" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("place_bid", { p_auction: auctionId, p_amount: Math.round(amount) });
  if (error) {
    const m = error.message;
    return {
      ok: false,
      error: m.includes("login")
        ? "กรุณาเข้าสู่ระบบก่อนเสนอราคา"
        : m.includes("own")
          ? "เสนอราคารถของตัวเองไม่ได้"
          : m.includes("too_low")
            ? "มีคนเสนอสูงกว่านี้แล้ว ลองเสนอใหม่"
            : m.includes("closed")
              ? "ประมูลนี้ปิดแล้ว"
              : m.includes("rate_limited")
                ? "เสนอราคาบ่อยเกินไป ลองใหม่ภายหลัง"
                : "เสนอราคาไม่สำเร็จ ลองใหม่อีกครั้ง",
    };
  }
  refresh();
  return { ok: true };
}

export async function acceptTopBid(auctionId: string): Promise<BidResult> {
  if (!isId(auctionId)) return { ok: false, error: "ไม่พบประมูลนี้" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_top_bid", { p_auction: auctionId });
  if (error) return { ok: false, error: error.message.includes("no_bids") ? "ยังไม่มีคนเสนอราคา" : "รับราคาไม่สำเร็จ" };
  redirect(`/messages/${data as string}`);
}

export async function cancelAuction(auctionId: string): Promise<BidResult> {
  if (!isId(auctionId)) return { ok: false, error: "ไม่พบประมูลนี้" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_auction", { p_auction: auctionId });
  if (error) return { ok: false, error: "ยกเลิกได้เฉพาะตอนที่ยังไม่มีคนเสนอราคา" };
  refresh();
  return { ok: true };
}
