"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { type ReportResult, reportCar } from "@/app/cars/[id]/actions";
import { REPORT_REASONS, type ReportReason, reportReasonLabel } from "@/lib/reports";

const errorText: Record<Exclude<ReportResult, { ok: true }>["error"], string> = {
  login: "",
  own: "ประกาศนี้เป็นของคุณเอง แจ้งรายงานไม่ได้",
  duplicate: "คุณแจ้งประกาศนี้ไปแล้ว ทีมงานกำลังตรวจสอบ",
  invalid: "กรุณาเลือกเหตุผล และใส่รายละเอียดถ้าเลือก “อื่นๆ”",
  failed: "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง",
};

export function ReportButton({ carId }: { carId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [result, setResult] = useState<ReportResult | null>(null);
  const [pending, start] = useTransition();

  function open() {
    setResult(null);
    dialog.current?.showModal();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) return setResult({ ok: false, error: "invalid" });
    start(async () => {
      const r = await reportCar(carId, reason, details);
      setResult(r);
      if (r.ok) {
        setReason("");
        setDetails("");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="inline-flex items-center gap-1.5 text-sm text-mu transition-colors hover:text-red-600 dark:hover:text-red-400"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4" aria-hidden>
          <path d="M4 22V4m0 0h12l-2 4 2 4H4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        แจ้งปัญหาประกาศนี้
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="report-title"
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-3xl text-left border border-ln bg-card p-0 text-tx shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        {result?.ok ? (
          <div className="p-6 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-2xl text-emerald-600">
              ✓
            </div>
            <h2 className="mt-4 text-lg font-semibold">ขอบคุณที่แจ้งให้ทราบ</h2>
            <p className="mt-1 text-sm text-mu">ทีมงานจะตรวจสอบประกาศนี้โดยเร็ว</p>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="btn mt-5 rounded-full bg-ac px-6 py-2.5 font-semibold text-on"
            >
              ปิด
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="p-6">
            <h2 id="report-title" className="text-lg font-semibold">
              แจ้งปัญหาประกาศ
            </h2>
            <p className="mt-1 text-sm text-mu">ข้อมูลของคุณจะไม่ถูกเปิดเผยให้ผู้ขายทราบ</p>

            <fieldset className="mt-4 space-y-2">
              <legend className="sr-only">เหตุผล</legend>
              {REPORT_REASONS.map((r) => (
                <label
                  key={r}
                  className="flex cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] border-ln px-4 py-2.5 text-sm transition-colors hover:border-ac/60 has-[:checked]:border-ac has-[:checked]:bg-sf"
                >
                  <input
                    type="radio"
                    name="reason"
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="accent-[var(--ac)]"
                  />
                  {reportReasonLabel[r]}
                </label>
              ))}
            </fieldset>

            <label className="mt-4 block text-sm text-mu">
              รายละเอียดเพิ่มเติม {reason === "other" ? <span className="text-ac2">*</span> : "(ถ้ามี)"}
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="เช่น ผู้ขายขอให้โอนมัดจำก่อนดูรถ"
                className="mt-1.5 w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 text-tx focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15"
              />
            </label>

            {result && !result.ok && (
              <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                {result.error === "login" ? (
                  <>
                    กรุณา{" "}
                    <Link href={`/login?next=/cars/${carId}`} className="font-semibold underline">
                      เข้าสู่ระบบ
                    </Link>{" "}
                    ก่อนแจ้งรายงาน
                  </>
                ) : (
                  errorText[result.error]
                )}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="rounded-full px-5 py-2.5 text-sm font-semibold text-mu hover:bg-sf"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={pending}
                className="btn rounded-full bg-ac px-6 py-2.5 text-sm font-semibold text-on disabled:opacity-60"
              >
                {pending ? "กำลังส่ง..." : "ส่งรายงาน"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
