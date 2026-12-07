"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MIN = 8;

function translate(message: string) {
  if (/different from the old/i.test(message)) return "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม";
  if (/reauthenticat|recent/i.test(message)) return "เพื่อความปลอดภัย กรุณาออกจากระบบแล้วเข้าใหม่ก่อนเปลี่ยนรหัสผ่าน";
  if (/session|not logged|missing/i.test(message)) return "ลิงก์หมดอายุ กรุณาขอลิงก์รีเซ็ตรหัสผ่านใหม่";
  if (/weak|at least/i.test(message)) return `รหัสผ่านต้องยาวอย่างน้อย ${MIN} ตัวอักษร`;
  if (/rate limit/i.test(message)) return "ทำรายการบ่อยเกินไป กรุณารอสักครู่";
  return message;
}

function strength(pw: string) {
  let score = 0;
  if (pw.length >= MIN) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;
  return Math.min(score, 4);
}
const strengthLabel = ["สั้นเกินไป", "พอใช้", "ดี", "ดีมาก", "แข็งแรงมาก"];

const field =
  "mt-1.5 w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 pr-16 text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15";

// New password + confirm, saved with supabase.auth.updateUser for the signed-in (or recovering) user.
export function NewPasswordForm({ submitLabel, onDone }: { submitLabel: string; onDone?: () => void }) {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const score = pw ? strength(pw) : -1;
  const mismatch = confirm.length > 0 && confirm !== pw;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < MIN) return setError(`รหัสผ่านต้องยาวอย่างน้อย ${MIN} ตัวอักษร`);
    if (pw !== confirm) return setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setError(translate(error.message));
    setPw("");
    setConfirm("");
    setDone(true);
    onDone?.();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-sm text-mu">
        รหัสผ่านใหม่
        <span className="relative block">
          <input
            type={show ? "text" : "password"}
            value={pw}
            onChange={(e) => {
              setPw(e.target.value);
              setDone(false);
            }}
            autoComplete="new-password"
            required
            minLength={MIN}
            className={field}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-2 top-1/2 mt-[3px] -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-mu hover:text-tx"
          >
            {show ? "ซ่อน" : "แสดง"}
          </button>
        </span>
        {score >= 0 && (
          <span className="mt-2 flex items-center gap-2" aria-live="polite">
            <span className="flex flex-1 gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    pw.length >= MIN && i < score ? (score >= 3 ? "bg-emerald-500" : "bg-ac") : "bg-ln"
                  }`}
                />
              ))}
            </span>
            <span className="w-20 text-right text-xs">{pw.length < MIN ? strengthLabel[0] : strengthLabel[score]}</span>
          </span>
        )}
      </label>
      <label className="block text-sm text-mu">
        ยืนยันรหัสผ่านใหม่
        <input
          type={show ? "text" : "password"}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          required
          aria-invalid={mismatch}
          className={`${field} aria-[invalid=true]:border-red-500`}
        />
        {mismatch && <span className="mt-1 block text-xs text-red-600 dark:text-red-400">รหัสผ่านไม่ตรงกัน</span>}
      </label>
      <p className="text-xs text-mu">อย่างน้อย {MIN} ตัวอักษร ผสมตัวเลขหรือสัญลักษณ์จะปลอดภัยขึ้น</p>

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="fade-up rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
          ✓ เปลี่ยนรหัสผ่านเรียบร้อยแล้ว
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="btn rounded-full bg-ac px-6 py-2.5 font-semibold text-on disabled:opacity-60"
      >
        {busy ? "กำลังบันทึก..." : submitLabel}
      </button>
    </form>
  );
}
