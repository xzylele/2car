"use client";

import { useRef, useState, useTransition } from "react";
import { btnGhost, btnPrimary, CloseButton, closeOnBackdrop, DIALOG_CLASS } from "@/components/dialog";
import { cancelFeaturedRequest, requestFeatured } from "./actions";

const DAYS = [7, 14, 30];

const Star = () => (
  <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
    <path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.8Z" />
  </svg>
);

/**
 * "ขอเป็นประกาศเด่น": the seller asks, an admin approves (0023_featured_requests.sql).
 * Shows the request waiting, or until when the listing is featured.
 */
export function FeaturedButton({
  carId,
  title,
  live,
  featuredLabel,
  canExtend,
  pending,
}: {
  carId: string;
  title: string;
  live: boolean;
  /** "17 ธ.ค." while featured, formatted on the server. */
  featuredLabel: string | null;
  /** Featured with 3 days or less left: may ask for more. */
  canExtend: boolean;
  pending: { id: string; days: number } | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [days, setDays] = useState(7);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const chip = "flex items-center gap-1.5 rounded-lg bg-ac/10 px-3 py-1.5 text-sm text-tx";

  if (pending) {
    return (
      <span className={chip}>
        <Star />
        รอแอดมินอนุมัติประกาศเด่น {pending.days} วัน
        <button
          type="button"
          disabled={busy}
          onClick={() => start(() => cancelFeaturedRequest(pending.id))}
          className="ml-1 text-mu underline-offset-2 hover:text-tx hover:underline disabled:opacity-50"
        >
          {busy ? "กำลังยกเลิก..." : "ยกเลิกคำขอ"}
        </button>
      </span>
    );
  }

  const canAsk = live && (!featuredLabel || canExtend);

  function open() {
    setDays(7);
    setNote("");
    setError(null);
    ref.current?.showModal();
  }

  function submit() {
    setError(null);
    start(async () => {
      const res = await requestFeatured(carId, days, note);
      if (res.ok) ref.current?.close();
      else setError(res.error);
    });
  }

  return (
    <>
      {featuredLabel && (
        <span className={chip}>
          <Star />
          ประกาศเด่นถึง {featuredLabel}
        </span>
      )}
      {canAsk && (
        <button
          type="button"
          onClick={open}
          className="flex items-center gap-1.5 rounded-lg border border-ln px-3 py-1.5 text-sm hover:bg-sf"
        >
          <span className="text-ac2 dark:text-ac">
            <Star />
          </span>
          {featuredLabel ? "ขอต่อเวลาประกาศเด่น" : "ขอเป็นประกาศเด่น"}
        </button>
      )}

      <dialog ref={ref} className={DIALOG_CLASS} onClick={closeOnBackdrop}>
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold">ขอเป็นประกาศเด่น</h2>
              <p className="mt-0.5 truncate text-sm text-mu">{title}</p>
            </div>
            <CloseButton onClick={() => ref.current?.close()} />
          </div>

          <ul className="mt-4 space-y-1.5 rounded-2xl bg-sf p-3 text-sm text-tx">
            <li>⭐ มีป้าย &ldquo;ประกาศเด่น&rdquo; และกรอบสีส้มบนการ์ดรถ</li>
            <li>⬆️ ขึ้นก่อนคันอื่นในหน้าค้นหารถ</li>
            <li>🏠 แสดงในหมวด &ldquo;รถแนะนำ&rdquo; หน้าแรก</li>
          </ul>

          <fieldset className="mt-4">
            <legend className="text-sm font-semibold">ระยะเวลา</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={days === d}
                  onClick={() => setDays(d)}
                  className="rounded-xl border-[1.5px] border-ln py-2 text-sm aria-pressed:border-ac aria-pressed:bg-ac/10 aria-pressed:font-semibold"
                >
                  {d} วัน
                </button>
              ))}
            </div>
          </fieldset>

          <label className="mt-4 block text-sm font-semibold">
            ข้อความถึงทีมงาน <span className="font-normal text-mu">(ไม่บังคับ)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="เช่น อยากให้ขึ้นช่วงสุดสัปดาห์นี้"
              className="mt-1.5 w-full rounded-xl border border-ln bg-bg px-3 py-2 font-normal text-tx focus:border-ac focus:outline-none"
            />
          </label>

          <p className="mt-3 text-xs text-mu">ทีมงานจะตรวจประกาศก่อนอนุมัติ และแจ้งผลในกระดิ่งแจ้งเตือน</p>
          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => ref.current?.close()} className={btnGhost}>
              ยกเลิก
            </button>
            <button type="button" onClick={submit} disabled={busy} className={btnPrimary}>
              {busy ? "กำลังส่ง..." : "ส่งคำขอ"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
