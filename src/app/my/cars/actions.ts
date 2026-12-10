"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { CarStatus } from "@/lib/cars";
import { reviewError } from "@/lib/reviews";
import { CAR_IMAGES_BUCKET } from "@/lib/supabase/env";

const STATUSES: CarStatus[] = ["draft", "active", "reserved", "sold"];

export async function setCarStatus(carId: string, status: CarStatus) {
  if (!STATUSES.includes(status)) throw new Error("invalid status");
  const { supabase, user } = await requireUser("/my/cars");
  const { error } = await supabase
    .from("cars")
    .update({ status })
    .eq("id", carId)
    .eq("seller_id", user.id);
  if (error) throw new Error(error.message);
  refresh();
}

export type BumpResult = { ok: true } | { ok: false; error: "wait" | "expired" | "failed" };

/** Moves a live listing to the top of "latest" (once per 24 hours, enforced by bump_car in SQL). */
export async function bumpCar(carId: string): Promise<BumpResult> {
  const { supabase } = await requireUser("/my/cars");
  const { error } = await supabase.rpc("bump_car", { p_car_id: carId });
  if (error) {
    const code = error.message.includes("wait") ? "wait" : error.message.includes("expired") ? "expired" : "failed";
    return { ok: false, error: code };
  }
  refresh();
  return { ok: true };
}

export type RenewResult = { ok: true } | { ok: false; error: string };

/** Gives a listing another 60 days (from 7 days before expiry; enforced by renew_car in SQL). */
export async function renewCar(carId: string): Promise<RenewResult> {
  const { supabase } = await requireUser("/my/cars");
  const { error } = await supabase.rpc("renew_car", { p_car_id: carId });
  if (error) {
    const m = error.message;
    return {
      ok: false,
      error:
        error.code === "PGRST202" || m.includes("renew_car")
          ? "ต่ออายุยังไม่พร้อม: ต้องรัน 0014_listing_expiry.sql ก่อน"
          : m.includes("too_early")
            ? "ต่ออายุได้เมื่อเหลือไม่เกิน 7 วัน"
            : "ต่ออายุไม่สำเร็จ ลองใหม่อีกครั้ง",
    };
  }
  refresh();
  return { ok: true };
}

export async function deleteCar(carId: string) {
  const { supabase, user } = await requireUser("/my/cars");

  const { data: images } = await supabase.from("car_images").select("storage_path").eq("car_id", carId);
  if (images && images.length > 0) {
    await supabase.storage.from(CAR_IMAGES_BUCKET).remove(images.map((i) => i.storage_path as string));
  }

  // car_images rows are removed by ON DELETE CASCADE.
  const { error } = await supabase.from("cars").delete().eq("id", carId).eq("seller_id", user.id);
  if (error) throw new Error(error.message);
  refresh();
}

export type SoldResult = { ok: true } | { ok: false; error: string };

/** Marks a car as sold, optionally to the buyer of one of its chats (that buyer can then review). */
export async function markCarSold(carId: string, conversationId: string | null): Promise<SoldResult> {
  const { supabase } = await requireUser("/my/cars");
  const { error } = await supabase.rpc("mark_car_sold", { p_car: carId, p_conversation: conversationId });
  if (error) {
    // Before 0012_reviews.sql: fall back to the plain status change.
    if (error.code === "PGRST202" || error.message.includes("mark_car_sold")) {
      await setCarStatus(carId, "sold");
      return { ok: true };
    }
    return { ok: false, error: reviewError(error.message) };
  }
  refresh();
  return { ok: true };
}

export type PlanResult = { ok: true } | { ok: false; error: string };

/** Lower the price by `step` every `everyDays` days, never below `floor` (run hourly by apply_price_plans). */
export async function savePricePlan(carId: string, step: number, everyDays: number, floor: number): Promise<PlanResult> {
  const { supabase } = await requireUser("/my/cars");
  if (![step, everyDays, floor].every(Number.isInteger) || step < 1000 || everyDays < 3 || everyDays > 60) {
    return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  }
  const { error } = await supabase.rpc("set_price_plan", {
    p_car: carId,
    p_step: step,
    p_every_days: everyDays,
    p_floor: floor,
  });
  if (error) {
    const m = error.message;
    return {
      ok: false,
      error:
        error.code === "PGRST202" || m.includes("set_price_plan")
          ? "ยังใช้ไม่ได้: ต้องรัน 0016_seller_tools.sql ก่อน"
          : m.includes("bad_floor")
            ? "ราคาต่ำสุดต้องน้อยกว่าราคาตอนนี้"
            : m.includes("not_allowed")
              ? "ตั้งได้เฉพาะประกาศที่กำลังเปิดขาย"
              : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
    };
  }
  refresh();
  return { ok: true };
}

export async function cancelPricePlan(carId: string): Promise<PlanResult> {
  const { supabase } = await requireUser("/my/cars");
  const { error } = await supabase.rpc("clear_price_plan", { p_car: carId });
  if (error) return { ok: false, error: "ยกเลิกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  refresh();
  return { ok: true };
}

export type FeaturedResult = { ok: true } | { ok: false; error: string };

/** Asks an admin to feature a listing for 7 / 14 / 30 days (request_featured in 0023_featured_requests.sql). */
export async function requestFeatured(carId: string, days: number, note: string): Promise<FeaturedResult> {
  const { supabase } = await requireUser("/my/cars");
  const { error } = await supabase.rpc("request_featured", { p_car: carId, p_days: days, p_note: note.slice(0, 300) });
  if (error) {
    const m = error.message;
    return {
      ok: false,
      error: m.includes("pending")
        ? "มีคำขอที่รออนุมัติอยู่แล้ว"
        : m.includes("already_featured")
          ? "ประกาศนี้ยังเป็นประกาศเด่นอยู่ ขอต่อเวลาได้เมื่อเหลือไม่เกิน 3 วัน"
          : m.includes("not_allowed")
            ? "ขอได้เฉพาะประกาศที่เปิดขายอยู่และยังไม่หมดอายุ"
            : "ส่งคำขอไม่สำเร็จ ลองใหม่อีกครั้ง",
    };
  }
  refresh();
  return { ok: true };
}

export async function cancelFeaturedRequest(requestId: string) {
  const { supabase } = await requireUser("/my/cars");
  const { error } = await supabase.rpc("cancel_featured_request", { p_request: requestId });
  if (error) throw new Error(error.message);
  refresh();
}

/** Opens a quick-sale auction (start_auction in 0025_auctions.sql). */
export async function startAuction(carId: string, hours: number, startPrice: number): Promise<FeaturedResult> {
  const { supabase } = await requireUser("/my/cars");
  const { error } = await supabase.rpc("start_auction", {
    p_car: carId,
    p_hours: hours,
    p_start_price: Math.round(startPrice),
  });
  if (error) {
    const m = error.message;
    return {
      ok: false,
      error: m.includes("open")
        ? "รถคันนี้กำลังประมูลอยู่แล้ว"
        : m.includes("invalid")
          ? "ราคาเริ่มต้นต้องอย่างน้อย ฿1,000"
          : m.includes("not_allowed")
            ? "เปิดประมูลได้เฉพาะประกาศที่ขายอยู่และยังไม่หมดอายุ"
            : "เปิดประมูลไม่สำเร็จ ลองใหม่อีกครั้ง",
    };
  }
  refresh();
  return { ok: true };
}
