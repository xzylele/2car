"use client";

import { useState, useTransition } from "react";
import { ratingWords } from "@/lib/reviews";
import { replyReview, submitReview } from "./actions";

const field =
  "w-full rounded-2xl border-[1.5px] border-ln bg-bg px-3 py-2.5 text-sm text-tx placeholder:text-mu focus:border-ac focus:outline-none";

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label="คะแนน" className="flex" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} ดาว · ${ratingWords[i]}`}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(0)}
            onClick={() => onChange(i)}
            className="p-0.5 transition-transform hover:scale-110 active:scale-95"
          >
            <svg viewBox="0 0 20 20" className={`size-9 ${i <= shown ? "text-amber-400" : "text-ln"}`} fill="currentColor" aria-hidden>
              <path d="M10 1.6l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.5l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7L10 1.6Z" />
            </svg>
          </button>
        ))}
      </div>
      <span className="text-sm font-semibold text-tx">{shown ? ratingWords[shown] : "แตะดาวเพื่อให้คะแนน"}</span>
    </div>
  );
}

export function ReviewForm({
  conversationId,
  sellerName,
  initial,
}: {
  conversationId: string;
  sellerName: string;
  initial?: { rating: number; body: string | null };
}) {
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [body, setBody] = useState(initial?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!rating) return setError("เลือกจำนวนดาวก่อน");
        setError(null);
        start(async () => {
          const res = await submitReview(conversationId, rating, body.trim());
          if (res.ok) setSaved(true);
          else setError(res.error);
        });
      }}
      className="space-y-3"
    >
      <StarPicker
        value={rating}
        onChange={(v) => {
          setRating(v);
          setSaved(false);
        }}
      />
      <textarea
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          setSaved(false);
        }}
        maxLength={1000}
        rows={3}
        placeholder={`เล่าประสบการณ์ซื้อรถกับ ${sellerName} เช่น ตรงเวลาไหม รถตรงตามประกาศไหม คุยง่ายไหม`}
        aria-label="รีวิว"
        className={field}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn rounded-full bg-ac px-5 py-2 text-sm font-semibold text-on disabled:opacity-50">
          {pending ? "กำลังบันทึก..." : initial ? "บันทึกการแก้ไข" : "ส่งรีวิว"}
        </button>
        {saved && <span className="text-sm text-emerald-700 dark:text-emerald-300">บันทึกแล้ว ขอบคุณสำหรับรีวิว</span>}
        {error && <span className="text-sm text-red-600 dark:text-red-400">{error}</span>}
      </div>
      <p className="text-xs text-mu">รีวิวจะแสดงต่อสาธารณะพร้อมชื่อของคุณ ผู้ขายตอบกลับได้ และแก้ไขได้ภายใน 30 วัน</p>
    </form>
  );
}

export function ReplyForm({ reviewId, initial }: { reviewId: string; initial: string | null }) {
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState(initial ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-ac2 hover:underline dark:text-ac">
        {initial ? "แก้ไขคำตอบ" : "ตอบกลับรีวิวนี้"}
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await replyReview(reviewId, reply.trim());
          if (res.ok) setOpen(false);
          else setError(res.error);
        });
      }}
      className="space-y-2"
    >
      <textarea
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        maxLength={1000}
        rows={3}
        autoFocus
        placeholder="ขอบคุณผู้ซื้อ หรือชี้แจงอย่างสุภาพ — คำตอบนี้ทุกคนเห็นได้"
        aria-label="คำตอบ"
        className={field}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className="btn rounded-full bg-ac px-4 py-1.5 text-sm font-semibold text-on disabled:opacity-50">
          {pending ? "กำลังบันทึก..." : "บันทึกคำตอบ"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-full px-3 py-1.5 text-sm text-mu hover:bg-sf">
          ยกเลิก
        </button>
        {initial && (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await replyReview(reviewId, "");
                if (res.ok) {
                  setReply("");
                  setOpen(false);
                } else setError(res.error);
              })
            }
            className="rounded-full px-3 py-1.5 text-sm text-red-600 hover:bg-red-500/10 dark:text-red-400"
          >
            ลบคำตอบ
          </button>
        )}
        {error && <span className="text-sm text-red-600 dark:text-red-400">{error}</span>}
      </div>
    </form>
  );
}
