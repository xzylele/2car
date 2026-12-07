"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { CarStatus } from "@/lib/cars";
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

export type BumpResult = { ok: true } | { ok: false; error: "wait" | "failed" };

/** Moves a live listing to the top of "latest" (once per 24 hours, enforced by bump_car in SQL). */
export async function bumpCar(carId: string): Promise<BumpResult> {
  const { supabase } = await requireUser("/my/cars");
  const { error } = await supabase.rpc("bump_car", { p_car_id: carId });
  if (error) return { ok: false, error: error.message.includes("wait") ? "wait" : "failed" };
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
