"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { PROVINCES } from "@/lib/provinces";
import { type ProfileField, type ProfileState, updateProfile } from "./actions";

export type ProfileValues = Record<ProfileField, string>;

const field =
  "mt-1.5 w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15 aria-[invalid=true]:border-red-500";

const initialState: ProfileState = { ok: false, message: "", errors: {} };

export function ProfileForm({
  userId,
  email,
  values: initialValues,
}: {
  userId: string;
  email: string;
  values: ProfileValues;
}) {
  const [state, formAction, pending] = useActionState(updateProfile, initialState);
  const values = state.values ?? initialValues;
  // Live preview of the avatar initial and name while typing.
  const [name, setName] = useState(initialValues.display_name);
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const err = state.errors;

  return (
    <form action={formAction} className="grid gap-6 lg:grid-cols-[280px_1fr]">
      {/* Preview card */}
      <aside className="h-fit rounded-3xl border border-ln bg-card p-6 text-center lg:sticky lg:top-24">
        <div className="mx-auto flex size-24 items-center justify-center rounded-full bg-ac font-display text-4xl font-bold text-on shadow-[0_16px_40px_-16px_rgb(255_106_19/0.9)]">
          {initial}
        </div>
        <p className="mt-4 truncate text-lg font-semibold text-tx">{name.trim() || "ยังไม่ได้ตั้งชื่อ"}</p>
        <p className="truncate text-sm text-mu">{email}</p>
        <Link
          href={`/sellers/${userId}`}
          className="btn mt-5 inline-flex rounded-full border-[1.5px] border-ln px-4 py-2 text-sm font-semibold text-tx hover:border-ac"
        >
          ดูหน้าโปรไฟล์สาธารณะ →
        </Link>
        <p className="mt-4 text-xs text-mu">ผู้ซื้อจะเห็นชื่อ จังหวัด และช่องทางติดต่อนี้ในหน้าประกาศของคุณ</p>
      </aside>

      <div className="space-y-6">
        <section className="rounded-3xl border border-ln bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-tx">ข้อมูลทั่วไป</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-mu sm:col-span-2">
              ชื่อที่แสดง <span className="text-ac2">*</span>
              <input
                name="display_name"
                required
                maxLength={60}
                defaultValue={values.display_name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น สมชาย หรือ ชื่อเต็นท์รถ"
                aria-invalid={!!err.display_name}
                className={field}
              />
              <FieldError msg={err.display_name} />
            </label>
            <label className="block text-sm text-mu">
              อีเมล
              <input value={email} readOnly disabled className={`${field} cursor-not-allowed opacity-70`} />
              <span className="mt-1 block text-xs">ใช้สำหรับเข้าสู่ระบบ ไม่แสดงต่อผู้อื่น</span>
            </label>
            <label className="block text-sm text-mu">
              จังหวัด
              <select
                name="province"
                defaultValue={values.province}
                aria-invalid={!!err.province}
                className={field}
              >
                <option value="">ไม่ระบุ</option>
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <FieldError msg={err.province} />
            </label>
          </div>
        </section>

        <section className="rounded-3xl border border-ln bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-tx">ช่องทางติดต่อ</h2>
          <p className="mt-1 text-sm text-mu">ใส่อย่างน้อย 1 ช่องทาง ผู้ซื้อจะกดโทรหรือทัก LINE ได้จากหน้าประกาศ</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-mu">
              เบอร์โทร
              <input
                name="phone"
                type="tel"
                inputMode="tel"
                maxLength={20}
                defaultValue={values.phone}
                placeholder="08x-xxx-xxxx"
                aria-invalid={!!err.phone}
                className={field}
              />
              <FieldError msg={err.phone} />
            </label>
            <label className="block text-sm text-mu">
              LINE ID
              <input
                name="line_id"
                maxLength={41}
                defaultValue={values.line_id}
                placeholder="ไอดีไลน์ หรือ @ร้าน"
                aria-invalid={!!err.line_id}
                className={field}
              />
              <FieldError msg={err.line_id} />
            </label>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="btn rounded-full bg-ac px-7 py-3 font-semibold text-on shadow-[0_10px_24px_-12px_rgb(255_106_19/0.9)] disabled:opacity-60"
          >
            {pending ? "กำลังบันทึก..." : "บันทึกโปรไฟล์"}
          </button>
          {state.message && (
            <p
              role="status"
              aria-live="polite"
              className={`fade-up rounded-full px-4 py-2 text-sm font-medium ${
                state.ok ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-red-500/10 text-red-700 dark:text-red-300"
              }`}
            >
              {state.ok ? "✓ " : ""}
              {state.message}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{msg}</span>;
}
