"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setBusy(false);
    // Same message whether or not the email exists, so accounts cannot be probed.
    if (error && /rate limit|security purposes/i.test(error.message)) {
      return setError("ขอลิงก์บ่อยเกินไป กรุณารอประมาณ 1 นาทีแล้วลองใหม่");
    }
    if (error && !/not found|user/i.test(error.message)) return setError("ส่งไม่สำเร็จ ลองใหม่อีกครั้ง");
    setSent(true);
  }

  if (sent) {
    return (
      <div className="text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-sf text-2xl">✉️</div>
        <h1 className="mt-4 text-xl font-bold">ตรวจสอบอีเมลของคุณ</h1>
        <p className="mt-2 text-sm text-mu">
          ถ้ามีบัญชีที่ใช้ <strong className="text-tx">{email}</strong> เราได้ส่งลิงก์ตั้งรหัสผ่านใหม่ไปแล้ว
          ลิงก์ใช้ได้ภายใน 1 ชั่วโมง (ถ้าไม่เห็น ลองดูในโฟลเดอร์ Spam)
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-ac2 hover:underline">
          กลับไปหน้าเข้าสู่ระบบ
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold">ลืมรหัสผ่าน</h1>
      <p className="mt-1 text-sm text-mu">กรอกอีเมลที่ใช้สมัคร เราจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-3">
        <label className="block text-sm font-medium text-tx">
          อีเมล
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ln bg-card px-3.5 py-2.5 text-sm focus:border-ac focus:outline-none focus:ring-2 focus:ring-ac/25"
          />
        </label>
        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="btn w-full rounded-xl bg-ac px-4 py-2.5 font-semibold text-on disabled:opacity-60"
        >
          {busy ? "กำลังส่ง..." : "ส่งลิงก์ตั้งรหัสผ่านใหม่"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-mu">
        นึกออกแล้ว?{" "}
        <Link href="/login" className="font-semibold text-ac2 hover:underline">
          เข้าสู่ระบบ
        </Link>
      </p>
    </>
  );
}
