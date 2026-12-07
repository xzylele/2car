"use client";

import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { markCarSold } from "./actions";

export type BuyerOption = { conversationId: string; name: string; avatarPath: string | null; lastAt: string | null };

const dayMonth = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });

/**
 * "ตั้งเป็นขายแล้ว" with a question: who bought it? Picking a buyer from the car's chats lets
 * that buyer review the seller. On a sold car the same dialog shows who it went to and lets
 * the seller correct it.
 */
export function SoldButton({
  carId,
  title,
  buyers,
  soldTo,
  isSold,
  reviewed,
}: {
  carId: string;
  title: string;
  buyers: BuyerOption[];
  /** Chat of the recorded buyer, if any. */
  soldTo: string | null;
  isSold: boolean;
  /** The recorded buyer already reviewed: the buyer can no longer be changed. */
  reviewed: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<string>(soldTo ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const buyerName = buyers.find((b) => b.conversationId === soldTo)?.name;

  function open() {
    setChoice(soldTo ?? buyers[0]?.conversationId ?? "");
    setError(null);
    ref.current?.showModal();
  }

  function submit() {
    start(async () => {
      const res = await markCarSold(carId, choice || null);
      if (res.ok) ref.current?.close();
      else setError(res.error);
    });
  }

  return (
    <>
      {isSold ? (
        soldTo ? (
          <span className="flex items-center gap-1 rounded-lg bg-sf px-3 py-1.5 text-sm text-tx">
            ขายให้ <b className="font-semibold">{buyerName ?? "ผู้ซื้อ"}</b>
            {reviewed ? (
              <span className="text-mu">· รีวิวแล้ว</span>
            ) : (
              <button type="button" onClick={open} className="ml-1 text-ac2 hover:underline dark:text-ac">
                เปลี่ยน
              </button>
            )}
          </span>
        ) : (
          buyers.length > 0 && (
            <button type="button" onClick={open} className="rounded-lg border border-ln px-3 py-1.5 text-sm hover:bg-sf">
              ระบุผู้ซื้อ
            </button>
          )
        )
      ) : (
        <button type="button" onClick={open} className="rounded-lg border border-ln px-3 py-1.5 text-sm hover:bg-sf">
          ตั้งเป็นขายแล้ว
        </button>
      )}

      <dialog
        ref={ref}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-3xl border border-ln bg-card p-0 text-tx shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]"
        onClose={() => setError(null)}
      >
        <div className="p-5">
          <h2 className="font-display text-lg font-bold">ขายรถคันนี้ให้ใคร?</h2>
          <p className="mt-1 truncate text-sm text-mu">{title}</p>
          <p className="mt-3 rounded-2xl bg-sf p-3 text-xs text-mu">
            เลือกผู้ซื้อจากแชท แล้วผู้ซื้อคนนั้นจะให้คะแนนและรีวิวคุณได้ รีวิวที่ดีช่วยให้ขายคันต่อไปได้ง่ายขึ้น
          </p>

          <fieldset className="mt-4 max-h-72 space-y-1.5 overflow-y-auto">
            <legend className="sr-only">ผู้ซื้อ</legend>
            {buyers.map((b) => (
              <label
                key={b.conversationId}
                className="flex cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] border-ln p-2.5 has-[:checked]:border-ac has-[:checked]:bg-sf"
              >
                <input
                  type="radio"
                  name="buyer"
                  value={b.conversationId}
                  checked={choice === b.conversationId}
                  onChange={() => setChoice(b.conversationId)}
                  className="accent-[var(--ac)]"
                />
                <Avatar path={b.avatarPath} name={b.name} size={32} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{b.name}</span>
                {b.lastAt && <span className="shrink-0 text-xs text-mu">แชทล่าสุด {dayMonth.format(new Date(b.lastAt))}</span>}
              </label>
            ))}
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] border-ln p-2.5 has-[:checked]:border-ac has-[:checked]:bg-sf">
              <input type="radio" name="buyer" value="" checked={choice === ""} onChange={() => setChoice("")} className="accent-[var(--ac)]" />
              <span className="text-sm font-medium">ขายนอก 2car / ไม่ระบุ</span>
            </label>
          </fieldset>

          {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className="rounded-full px-4 py-2 text-sm text-mu hover:bg-sf hover:text-tx">
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={pending}
              className="btn rounded-full bg-ac px-5 py-2 text-sm font-semibold text-on disabled:opacity-50"
            >
              {pending ? "กำลังบันทึก..." : isSold ? "บันทึก" : "ยืนยันขายแล้ว"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
