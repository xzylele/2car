"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getBrands } from "@/lib/cars";
import { saveSearch } from "@/app/my/searches/actions";
import { MAX_OPEN_WANTED, type WantedField, type WantedStatus, parseWantedForm, wantedFilters, type WantedAd } from "@/lib/wanted";
import { searchQuery } from "@/lib/saved-searches";

export type WantedState = {
  message: string;
  errors: Partial<Record<WantedField, string>>;
  /** React resets the form after an action, so the values to show again are sent back. */
  values?: Record<string, string>;
};

const NEED_SQL = "ระบบประกาศขอซื้อยังไม่พร้อม: ต้องรัน supabase/migrations/0019_wanted.sql ใน Supabase ก่อน";

function formValues(fd: FormData) {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
}

/** Create (no id) or edit (id) a wanted ad, then go to its page. */
export async function saveWanted(id: string | null, _prev: WantedState, fd: FormData): Promise<WantedState> {
  const { supabase, user } = await requireUser(id ? `/wanted/${id}/edit` : "/wanted/new");
  const brands = await getBrands();
  const { input, errors } = parseWantedForm(
    fd,
    brands.map((b) => b.id),
    new Date().getFullYear(),
  );
  if (Object.keys(errors).length > 0) return { message: "กรุณาตรวจสอบข้อมูลอีกครั้ง", errors, values: formValues(fd) };

  let savedId = id;
  if (id) {
    const { error } = await supabase.from("wanted_ads").update(input).eq("id", id).eq("user_id", user.id);
    if (error) return { message: failMessage(error.message), errors: {}, values: formValues(fd) };
  } else {
    const { data, error } = await supabase
      .from("wanted_ads")
      .insert({ ...input, user_id: user.id })
      .select("id")
      .single();
    if (error || !data) return { message: failMessage(error?.message ?? ""), errors: {}, values: formValues(fd) };
    savedId = data.id as string;
  }

  // "แจ้งเตือนเมื่อมีรถใหม่ตรงสเปก": a saved search with push alerts (0005 + 0010).
  if (fd.get("alert") === "1") {
    const brand = brands.find((b) => b.id === input.brand_id);
    const filters = wantedFilters({ ...input, brands: brand ? { name: brand.name, slug: brand.slug } : null } as WantedAd);
    await saveSearch(searchQuery(filters));
  }

  redirect(`/wanted/${savedId}?saved=1`);
}

function failMessage(msg: string) {
  if (/wanted_limit/.test(msg)) return `เปิดประกาศขอซื้อได้พร้อมกันไม่เกิน ${MAX_OPEN_WANTED} ประกาศ ปิดประกาศเก่าก่อน`;
  if (/wanted_ads|relation|schema cache/.test(msg)) return NEED_SQL;
  if (/row-level security|banned/.test(msg)) return "บัญชีนี้ลงประกาศไม่ได้ในตอนนี้";
  return "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง";
}

export async function setWantedStatus(id: string, status: WantedStatus): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser(`/wanted/${id}`);
  const { error } = await supabase.from("wanted_ads").update({ status }).eq("id", id).eq("user_id", user.id);
  if (error) return { error: failMessage(error.message) };
  refresh();
  return {};
}

export async function deleteWanted(id: string) {
  const { supabase, user } = await requireUser(`/wanted/${id}`);
  await supabase.from("wanted_ads").delete().eq("id", id).eq("user_id", user.id);
  redirect("/my/wanted");
}

export type OfferState = { error?: string };

const OFFER_ERRORS: Record<string, string> = {
  login: "เข้าสู่ระบบก่อนเสนอรถ",
  banned: "บัญชีนี้เสนอรถไม่ได้ในตอนนี้",
  not_found: "ประกาศนี้ปิดไปแล้ว",
  own: "นี่เป็นประกาศของคุณเอง",
  car: "เลือกรถที่กำลังขายอยู่ของคุณ",
  no_match: "รถคันนี้ไม่ตรงกับประกาศ (ยี่ห้อ ประเภท หรือราคาเกินงบมากไป)",
  already: "เสนอรถคันนี้ให้ประกาศนี้ไปแล้ว",
  too_many: "เสนอรถให้ประกาศเดียวได้ไม่เกิน 3 คัน",
  rate_limited: "วันนี้เสนอรถครบ 20 ครั้งแล้ว ลองใหม่พรุ่งนี้",
  blocked: "แชทกับผู้ซื้อคนนี้ถูกบล็อกอยู่",
  note: "ข้อความยาวเกิน 500 ตัวอักษร",
};

/** Seller offers one of their cars: opens the chat with the buyer and goes there. */
export async function offerCar(wantedId: string, _prev: OfferState, fd: FormData): Promise<OfferState> {
  const { supabase } = await requireUser(`/wanted/${wantedId}`);
  const carId = String(fd.get("car_id") ?? "");
  if (!carId) return { error: "เลือกรถที่จะเสนอ" };
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  const { data, error } = await supabase.rpc("offer_car_for_wanted", {
    p_wanted: wantedId,
    p_car: carId,
    p_note: note || null,
  });
  if (error || !data) {
    const msg = error?.message ?? "";
    return {
      error: OFFER_ERRORS[msg] ?? (/function|schema cache/.test(msg) ? NEED_SQL : "เสนอรถไม่สำเร็จ ลองใหม่อีกครั้ง"),
    };
  }
  redirect(`/messages/${data as string}`);
}
