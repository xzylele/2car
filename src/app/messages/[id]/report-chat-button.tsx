"use client";

import { useRef, useState, useTransition } from "react";
import { CHAT_REPORT_REASONS, type ChatReportReason, chatReportReasonLabel } from "@/lib/chat";
import { type ChatReportResult, reportChat } from "../actions";

const errorText: Record<Exclude<ChatReportResult, { ok: true }>["error"], string> = {
  duplicate: "คุณรายงานแชทนี้ไปแล้ว ทีมงานกำลังตรวจสอบ",
  invalid: "กรุณาเลือกเหตุผล และใส่รายละเอียดถ้าเลือก “อื่นๆ”",
  failed: "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง",
};

export function ReportChatButton({ conversationId, otherName }: { conversationId: string; otherName: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ChatReportReason | "">("");
  const [details, setDetails] = useState("");
  const [result, setResult] = useState<ChatReportResult | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) return setResult({ ok: false, error: "invalid" });
    start(async () => {
      const r = await reportChat(conversationId, reason, details);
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
        onClick={() => {
          setResult(null);
          dialog.current?.showModal();
        }}
        className="rounded-full px-3 py-1.5 text-xs text-mu hover:bg-sf hover:text-red-600 dark:hover:text-red-400"
      >
        รายงาน
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="report-chat-title"
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-3xl border border-ln bg-card p-0 text-left text-tx shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        {result?.ok ? (
          <div className="p-6 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-2xl text-emerald-600">
              ✓
            </div>
            <h2 className="mt-4 text-lg font-semibold">ส่งรายงานแล้ว</h2>
            <p className="mt-1 text-sm text-mu">
              ทีมงานจะอ่านแชทนี้และตรวจสอบโดยเร็ว ถ้าไม่อยากคุยต่อ กด &ldquo;บล็อก&rdquo; ได้เลย
            </p>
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
            <h2 id="report-chat-title" className="text-lg font-semibold">
              รายงานแชทกับ {otherName}
            </h2>
            <p className="mt-1 text-sm text-mu">ทีมงานจะเปิดอ่านข้อความในแชทนี้เพื่อตรวจสอบ อีกฝ่ายจะไม่รู้ว่าใครรายงาน</p>

            <fieldset className="mt-4 space-y-2">
              <legend className="sr-only">เหตุผล</legend>
              {CHAT_REPORT_REASONS.map((r) => (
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
                  {chatReportReasonLabel[r]}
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
                className="mt-1.5 w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 text-tx focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15"
              />
            </label>

            {result && !result.ok && (
              <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                {errorText[result.error]}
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
