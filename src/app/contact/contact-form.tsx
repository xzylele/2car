"use client";

import { useState, useTransition } from "react";
import { CONTACT_TOPICS, type ContactTopic } from "@/lib/contact";
import { sendContactMessage } from "./actions";

const field =
  "mt-1 w-full rounded-2xl border-[1.5px] border-ln bg-bg px-3.5 py-2.5 text-sm text-tx placeholder:text-mu focus:border-ac focus:outline-none";

export function ContactForm({ name, email, topic }: { name: string; email: string; topic?: ContactTopic }) {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  if (sent) {
    return (
      <div className="rounded-3xl border border-ln bg-card p-8 text-center">
        <p className="text-4xl" aria-hidden>
          ✅
        </p>
        <p className="mt-3 font-display text-xl font-bold text-tx">ได้รับข้อความแล้ว</p>
        <p className="mt-1 text-sm text-mu">ทีมงานจะตอบกลับทางอีเมลที่คุณให้ไว้ โดยปกติภายใน 2–3 วันทำการ</p>
        <button type="button" onClick={() => setSent(false)} className="mt-5 text-sm font-semibold text-ac2 hover:underline dark:text-ac">
          ส่งข้อความอีก
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const res = await sendContactMessage(form);
          if (res.ok) setSent(true);
          else setError(res.error);
        });
      }}
      className="grid gap-4 rounded-3xl border border-ln bg-card p-6 sm:grid-cols-2"
    >
      <label className="text-sm font-medium text-tx">
        ชื่อ
        <input name="name" required maxLength={100} defaultValue={name} autoComplete="name" className={field} />
      </label>
      <label className="text-sm font-medium text-tx">
        อีเมลสำหรับตอบกลับ
        <input name="email" type="email" required maxLength={200} defaultValue={email} autoComplete="email" className={field} />
      </label>
      <label className="text-sm font-medium text-tx sm:col-span-2">
        หัวข้อ
        <select name="topic" required defaultValue={topic ?? "question"} className={field}>
          {Object.entries(CONTACT_TOPICS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium text-tx sm:col-span-2">
        รายละเอียด
        <textarea
          name="body"
          required
          minLength={10}
          maxLength={3000}
          rows={6}
          placeholder="เล่ารายละเอียด ถ้าเกี่ยวกับประกาศหรือผู้ใช้ ให้แนบลิงก์ประกาศหรือหน้าผู้ขายมาด้วย"
          className={field}
        />
      </label>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="btn rounded-full bg-ac px-6 py-2.5 text-sm font-semibold text-on disabled:opacity-50">
          {pending ? "กำลังส่ง..." : "ส่งข้อความ"}
        </button>
        {error && <span className="text-sm text-red-600 dark:text-red-400">{error}</span>}
      </div>
      <p className="text-xs text-mu sm:col-span-2">
        เราใช้ชื่อและอีเมลนี้เพื่อตอบกลับเรื่องที่คุณแจ้งเท่านั้น ตาม
        <a href="/privacy" className="mx-1 underline">
          นโยบายความเป็นส่วนตัว
        </a>
      </p>
    </form>
  );
}
