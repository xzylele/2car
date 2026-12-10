"use server";

import { getUser } from "@/lib/auth";
import { CONTACT_TOPICS, type ContactTopic } from "@/lib/contact";
import { createClient } from "@/lib/supabase/server";

export type ContactResult = { ok: true } | { ok: false; error: string };

export async function sendContactMessage(form: FormData): Promise<ContactResult> {
  // Bots fill every field; people never see this one.
  if (String(form.get("website") ?? "")) return { ok: true };

  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  const email = String(form.get("email") ?? "").trim().slice(0, 200);
  const topic = String(form.get("topic") ?? "") as ContactTopic;
  const body = String(form.get("body") ?? "").trim().slice(0, 3000);

  if (!name) return { ok: false, error: "ใส่ชื่อของคุณ" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "อีเมลไม่ถูกต้อง" };
  if (!(topic in CONTACT_TOPICS)) return { ok: false, error: "เลือกหัวข้อ" };
  if (body.length < 10) return { ok: false, error: "เขียนรายละเอียดอย่างน้อย 10 ตัวอักษร" };

  const user = await getUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("contact_messages")
    .insert({ name, email, topic, body, user_id: user?.id ?? null });
  if (error) {
    if (error.message.includes("rate_limited")) return { ok: false, error: "ส่งบ่อยเกินไป ลองใหม่ในอีก 1 ชั่วโมง" };
    if (error.message.includes("busy")) {
      return { ok: false, error: "ตอนนี้มีข้อความเข้ามามาก ลองใหม่ในอีก 10 นาที หรือเข้าสู่ระบบแล้วส่งได้ทันที" };
    }
    if (error.code === "42P01" || error.code === "PGRST205") return { ok: false, error: "ระบบติดต่อยังไม่พร้อม ลองใหม่ภายหลัง" };
    return { ok: false, error: "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
  return { ok: true };
}
