"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { DELETE_CONFIRM_TEXT } from "@/lib/account";
import { deleteAccount } from "./actions";

export function PrivacySection({ email, isAdmin }: { email: string; isAdmin: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <section id="privacy" className="mt-6 scroll-mt-24 rounded-3xl border border-ln bg-card p-5 sm:p-6 lg:ml-[304px]">
      <h2 className="text-lg font-semibold text-tx">ความเป็นส่วนตัว</h2>
      <p className="mt-1 text-sm text-mu">
        สิทธิ์ของคุณตาม PDPA อ่านรายละเอียดได้ที่{" "}
        <Link href="/privacy" className="text-ac2 underline dark:text-ac">
          นโยบายความเป็นส่วนตัว
        </Link>
      </p>

      <div className="mt-5 flex flex-col gap-4 border-t border-ln pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium text-tx">ดาวน์โหลดข้อมูลของฉัน</p>
          <p className="text-sm text-mu">โปรไฟล์ ประกาศ แชท ข้อเสนอ นัดหมาย และรีวิวทั้งหมด เป็นไฟล์ JSON</p>
        </div>
        <a
          href="/my/export"
          download
          className="btn shrink-0 rounded-full border-[1.5px] border-ln px-5 py-2 text-center text-sm font-semibold text-tx hover:border-ac"
        >
          ดาวน์โหลด
        </a>
      </div>

      <div className="mt-5 flex flex-col gap-4 border-t border-ln pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium text-red-700 dark:text-red-400">ลบบัญชี</p>
          <p className="text-sm text-mu">ลบบัญชีและข้อมูลทั้งหมดถาวร กู้คืนไม่ได้</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setConfirmText("");
            setError(null);
            dialog.current?.showModal();
          }}
          className="shrink-0 rounded-full border-[1.5px] border-red-500/40 px-5 py-2 text-sm font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
        >
          ลบบัญชี…
        </button>
      </div>

      <dialog
        ref={dialog}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-3xl border border-ln bg-card p-0 text-tx shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]"
      >
        <form
          className="p-6"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              // On success the action redirects away; it only returns on failure.
              const res = await deleteAccount(confirmText);
              setError(res.error);
            });
          }}
        >
          <h2 className="font-display text-xl font-bold text-tx">ลบบัญชีถาวร?</h2>
          <p className="mt-2 text-sm text-mu">บัญชี {email} และทุกอย่างต่อไปนี้จะถูกลบทันที กู้คืนไม่ได้</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-tx">
            <li>ประกาศขายรถและรูปภาพทั้งหมด</li>
            <li>แชททั้งหมด รวมถึงฝั่งของคู่สนทนาด้วย</li>
            <li>ข้อเสนอราคา นัดหมาย และรีวิวที่คุณเขียนหรือได้รับ</li>
            <li>รถที่ชอบ การค้นหาที่บันทึก และการแจ้งเตือน</li>
          </ul>
          {isAdmin && (
            <p className="mt-3 rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">
              บัญชีนี้เป็นแอดมิน ถ้าลบแล้ว ต้องมีแอดมินคนอื่นดูแลเว็บต่อ
            </p>
          )}
          <p className="mt-3 text-sm text-mu">
            อยากเก็บข้อมูลไว้ก่อน?{" "}
            <a href="/my/export" download className="text-ac2 underline dark:text-ac">
              ดาวน์โหลดข้อมูลของฉัน
            </a>
          </p>
          <label className="mt-4 block text-sm font-medium text-tx">
            พิมพ์ &ldquo;{DELETE_CONFIRM_TEXT}&rdquo; เพื่อยืนยัน
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
              className="mt-1 w-full rounded-2xl border-[1.5px] border-ln bg-bg px-3.5 py-2.5 text-sm text-tx focus:border-red-500 focus:outline-none"
            />
          </label>
          {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()} className="rounded-full px-4 py-2 text-sm text-mu hover:bg-sf hover:text-tx">
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={pending || confirmText.trim() !== DELETE_CONFIRM_TEXT}
              className="rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40"
            >
              {pending ? "กำลังลบ..." : "ลบบัญชีถาวร"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
