"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import { PROVINCES } from "@/lib/provinces";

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
    .update({
      display_name: displayName,
      phone,
      line_id: lineId || null,
      province: province || null,
    })
    .eq("id", user.id);
  if (error) return { ok: false, message: `บันทึกไม่สำเร็จ: ${error.message}`, errors: {}, values: submitted };

  refresh();
  return { ok: true, message: "บันทึกโปรไฟล์แล้ว", errors: {}, values: { ...submitted, phone: phone ?? "" } };
}
