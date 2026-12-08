"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cleanCondition } from "@/lib/condition";
import { CAR_IMAGES_BUCKET } from "@/lib/supabase/env";

export type ConditionResult = { ok: true } | { ok: false; error: string };

/** Saves the checklist of one of my cars, and deletes service-book photos it no longer uses. */
export async function saveCondition(carId: string, raw: unknown): Promise<ConditionResult> {
  const { supabase, user } = await requireUser(`/my/cars/${carId}/condition`);
  const prefix = `${user.id}/${carId}/docs/`;
  const condition = cleanCondition(raw, prefix);

  const { data: before, error: readErr } = await supabase
    .from("cars")
    .select("condition")
    .eq("id", carId)
    .eq("seller_id", user.id)
    .maybeSingle();
  if (readErr) {
    return {
      ok: false,
      error: /condition/.test(readErr.message) ? "ยังใช้ไม่ได้: ต้องรัน 0017_car_condition.sql ก่อน" : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
    };
  }
  if (!before) return { ok: false, error: "ไม่พบประกาศนี้" };

  const { error } = await supabase.from("cars").update({ condition }).eq("id", carId).eq("seller_id", user.id);
  if (error) return { ok: false, error: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };

  const oldDocs = cleanCondition(before.condition, prefix)?.docs ?? [];
  const keep = new Set(condition?.docs ?? []);
  const gone = oldDocs.filter((d) => !keep.has(d));
  if (gone.length) await supabase.storage.from(CAR_IMAGES_BUCKET).remove(gone);

  refresh();
  return { ok: true };
}
