"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { DELETE_CONFIRM_TEXT } from "@/lib/account";
import { requireUser } from "@/lib/auth";
import { SHOP_SLUG_RE } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import { PROVINCES } from "@/lib/provinces";
import { CAR_IMAGES_BUCKET } from "@/lib/supabase/env";

export type ProfileField = "display_name" | "phone" | "line_id" | "province";

export type ProfileState = {
  ok: boolean;
  message: string;
  errors: Partial<Record<ProfileField, string>>;
  // React resets the form after an action, so the values to show next are sent back.
  values?: Record<ProfileField, string>;
};

// Accepts 0812345678, 081-234-5678, +66 81 234 5678 ... and stores it as 081-234-5678 / 02-123-4567.
function normalizePhone(raw: string) {
  let digits = raw.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+66")) digits = `0${digits.slice(3)}`;
  if (!/^0\d{8,9}$/.test(digits)) return null;
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
}

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const { supabase, user } = await requireUser("/my/profile");
  const get = (k: ProfileField) => String(formData.get(k) ?? "").trim();

  const errors: ProfileState["errors"] = {};

  const displayName = get("display_name").replace(/\s+/g, " ");
  if (!displayName) errors.display_name = "กรุณาใส่ชื่อที่จะแสดงบนประกาศ";
  else if (displayName.length > 60) errors.display_name = "ชื่อยาวได้ไม่เกิน 60 ตัวอักษร";

  const phoneRaw = get("phone");
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  if (phoneRaw && !phone) errors.phone = "เบอร์โทรไม่ถูกต้อง เช่น 081-234-5678";

  const lineId = get("line_id").replace(/^@\s*/, "@");
  if (lineId && !/^@?[a-zA-Z0-9._-]{2,40}$/.test(lineId)) {
    errors.line_id = "LINE ID ใช้ได้เฉพาะ a-z 0-9 . _ - (ยาว 2–40 ตัว)";
  }

  const province = get("province");
  if (province && !(PROVINCES as readonly string[]).includes(province)) errors.province = "กรุณาเลือกจังหวัดจากรายการ";

  const submitted = { display_name: displayName, phone: phoneRaw, line_id: lineId, province };
  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "กรุณาตรวจสอบข้อมูลอีกครั้ง", errors, values: submitted };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, province: province || null })
    .eq("id", user.id);
  // Phone and LINE are private (0020_security_hardening.sql): shown only while selling.
  const { error: contactError } = error
    ? { error: null }
    : await supabase
        .from("profile_contacts")
        .upsert({ user_id: user.id, phone, line_id: lineId || null, updated_at: new Date().toISOString() });
  if (error || contactError) return { ok: false, message: `บันทึกไม่สำเร็จ: ${(error ?? contactError)!.message}`, errors: {}, values: submitted };

  refresh();
  return { ok: true, message: "บันทึกโปรไฟล์แล้ว", errors: {}, values: { ...submitted, phone: phone ?? "" } };
}

export type DeleteAccountResult = { ok: false; error: string };

/**
 * PDPA right to erasure: deletes the user's photo files, then the account itself
 * (delete_my_account in 0013 removes auth.users; everything else cascades), then signs out.
 */
export async function deleteAccount(confirmText: string): Promise<DeleteAccountResult> {
  if (confirmText.trim() !== DELETE_CONFIRM_TEXT) return { ok: false, error: `พิมพ์คำว่า "${DELETE_CONFIRM_TEXT}" ให้ตรง` };
  const { supabase, user } = await requireUser("/my/profile");

  // Files can't be removed from SQL: list everything under "<uid>/" (cars and avatar) and remove it.
  const files: string[] = [];
  const walk = async (prefix: string, depth: number) => {
    const { data } = await supabase.storage.from(CAR_IMAGES_BUCKET).list(prefix, { limit: 1000 });
    for (const item of data ?? []) {
      const path = `${prefix}/${item.name}`;
      if (item.id) files.push(path);
      else if (depth < 3) await walk(path, depth + 1);
    }
  };
  await walk(user.id, 0);
  for (let i = 0; i < files.length; i += 100) {
    await supabase.storage.from(CAR_IMAGES_BUCKET).remove(files.slice(i, i + 100));
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    if (error.code === "PGRST202") return { ok: false, error: "ระบบลบบัญชียังไม่พร้อม (ต้องรัน 0013_account_privacy.sql ก่อน)" };
    return { ok: false, error: "ลบบัญชีไม่สำเร็จ ลองใหม่อีกครั้ง หรือติดต่อทีมงาน" };
  }
  await supabase.auth.signOut().catch(() => {});
  redirect("/account-deleted");
}

export type ShopField = "shop_slug" | "shop_about" | "shop_hours" | "shop_address";

export type ShopState = {
  ok: boolean;
  message: string;
  errors: Partial<Record<ShopField, string>>;
  values?: Record<ShopField, string>;
};

/** Names a shop must not take: they look official or belong to the site. */
const RESERVED_SLUGS = ["2car", "admin", "official", "support", "help", "staff", "team", "shop", "new", "test"];

const SHOP_LIMITS: Record<Exclude<ShopField, "shop_slug">, number> = {
  shop_about: 1000,
  shop_hours: 200,
  shop_address: 300,
};

/** Shop page settings: the /shop/<slug> address, about text, opening hours and address. */
export async function updateShop(_prev: ShopState, formData: FormData): Promise<ShopState> {
  const { supabase, user } = await requireUser("/my/profile");
  const get = (k: ShopField) => String(formData.get(k) ?? "").trim();
  const values = {
    shop_slug: get("shop_slug").toLowerCase(),
    shop_about: get("shop_about"),
    shop_hours: get("shop_hours"),
    shop_address: get("shop_address"),
  };
  const errors: ShopState["errors"] = {};

  const slug = values.shop_slug;
  if (slug && !SHOP_SLUG_RE.test(slug)) {
    errors.shop_slug = "ใช้ a-z 0-9 และ - ยาว 3–30 ตัว ห้ามขึ้นต้นหรือลงท้ายด้วย -";
  } else if (slug && RESERVED_SLUGS.some((r) => slug === r || slug.startsWith(`${r}-`))) {
    errors.shop_slug = "ชื่อนี้สงวนไว้ ลองชื่ออื่น";
  }
  for (const [k, max] of Object.entries(SHOP_LIMITS) as [keyof typeof SHOP_LIMITS, number][]) {
    if (values[k].length > max) errors[k] = `ยาวได้ไม่เกิน ${formatNumber(max)} ตัวอักษร`;
  }
  if (Object.keys(errors).length > 0) return { ok: false, message: "กรุณาตรวจสอบข้อมูลอีกครั้ง", errors, values };

  // Shop pin (0018_map.sql): both or neither, inside Thailand.
  const lat = Number(formData.get("shop_lat"));
  const lng = Number(formData.get("shop_lng"));
  const hasPin = formData.get("shop_lat") !== "" && Number.isFinite(lat) && Number.isFinite(lng) && lat > 5 && lat < 21 && lng > 97 && lng < 106;
  const pinFields = formData.has("shop_pin_changed") ? { shop_lat: hasPin ? lat : null, shop_lng: hasPin ? lng : null } : {};

  const { error } = await supabase
    .from("profiles")
    .update({
      ...pinFields,
      shop_slug: slug || null,
      shop_about: values.shop_about || null,
      shop_hours: values.shop_hours || null,
      shop_address: values.shop_address || null,
    })
    .eq("id", user.id);
  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "ชื่อนี้มีร้านอื่นใช้แล้ว", errors: { shop_slug: "ชื่อนี้มีร้านอื่นใช้แล้ว" }, values };
    }
    const missing = error.code === "PGRST204" || /shop_/.test(error.message);
    return {
      ok: false,
      message: missing
        ? /shop_l(at|ng)/.test(error.message)
          ? "ยังบันทึกหมุดร้านไม่ได้: ต้องรัน 0018_map.sql ก่อน"
          : "ยังใช้ไม่ได้: ต้องรัน 0016_seller_tools.sql ก่อน"
        : `บันทึกไม่สำเร็จ: ${error.message}`,
      errors: {},
      values,
    };
  }

  refresh();
  return {
    ok: true,
    message: slug ? "บันทึกหน้าร้านแล้ว" : "ปิดหน้าร้านแล้ว",
    errors: {},
    values,
  };
}
