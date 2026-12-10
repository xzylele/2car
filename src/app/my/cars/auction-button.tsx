"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { btnGhost, btnPrimary, CloseButton, closeOnBackdrop, DIALOG_CLASS } from "@/components/dialog";
import { AUCTION_HOURS } from "@/lib/auctions";
import { formatNumber, formatPrice } from "@/lib/format";
import { startAuction } from "./actions";

export type MyAuction = {
  id: string;
  status: "open" | "ended";
  current_price: number | null;
  bid_count: number;
  /** "12 ธ.ค. 18:00", formatted on the server. */
  endsLabel: string;
};

const Gavel = () => (
  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10M16 16l6-6M8 8l6-6M9 7l8 8M21 11l-8-8" />
  </svg>
);

/**
 * "เปิดประมูล": a 24 / 48 / 72-hour quick-sale auction (0025_auctions.sql).
 * While one runs, or has ended with bids, shows where it stands and links to the car page,
 * where the seller accepts the top bid.
 */
export function AuctionButton({
  carId,
  title,
  price,
  canStart,
  auction,
}: {
  carId: string;
  title: string;
  price: number;
  canStart: boolean;
  auction: MyAuction | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const suggested = Math.max(1000, Math.round((price * 0.8) / 1000) * 1000);
  const [hours, setHours] = useState<number>(48);
  const [startPrice, setStartPrice] = useState(suggested);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const chip = "flex items-center gap-1.5 rounded-lg bg-ac/10 px-3 py-1.5 text-sm text-tx";

  if (auction) {
    const top = auction.current_price;
    return (
      <Link href={`/cars/${carId}`} className={`${chip} hover:bg-ac/15`}>
        <span className="text-ac2 dark:text-ac">
          <Gavel />
        </span>
        {auction.status === "open" ? (
          <>
            กำลังประมูล · {top != null ? `${formatPrice(top)} (${formatNumber(auction.bid_count)} ราคา)` : "ยังไม่มีคนเสนอ"} · ปิด{" "}
            {auction.endsLabel}
          </>
        ) : (
          <>ประมูลจบ ราคาสูงสุด {formatPrice(top ?? 0)} · กดเพื่อรับราคา</>
        )}
      </Link>
    );
  }

  if (!canStart) return null;

  function open() {
    setHours(48);
    setStartPrice(suggested);
    setError(null);
    ref.current?.showModal();
  }

  function submit() {
    setError(null);
    start(async () => {
      const res = await startAuction(carId, hours, startPrice);
      if (res.ok) ref.current?.close();
      else setError(res.error);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="flex items-center gap-1.5 rounded-lg border border-ln px-3 py-1.5 text-sm hover:bg-sf"
      >
        <span className="text-ac2 dark:text-ac">
          <Gavel />
        </span>
        เปิดประมูลขายด่วน
      </button>

      <dialog ref={ref} className={DIALOG_CLASS} onClick={closeOnBackdrop}>
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold">ประมูลขายด่วน</h2>
              <p className="mt-0.5 truncate text-sm text-mu">{title}</p>
            </div>
            <CloseButton onClick={() => ref.current?.close()} />
          </div>

          <ul className="mt-4 space-y-1.5 rounded-2xl bg-sf p-3 text-sm text-tx">
            <li>🔔 เต็นท์รถและร้านบน 2car ได้รับแจ้งเตือนทันที</li>
            <li>📈 ผู้ซื้อเสนอราคาแข่งกัน ครั้งละอย่างน้อย ฿1,000</li>
            <li>🤝 คุณเลือกรับราคาเองได้ตลอด ไม่ต้องรอปิด ไม่พอใจก็ไม่ต้องรับ</li>
          </ul>

          <fieldset className="mt-4">
            <legend className="text-sm font-semibold">เปิดประมูลนาน</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {AUCTION_HOURS.map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={hours === h}
                  onClick={() => setHours(h)}
                  className="rounded-xl border-[1.5px] border-ln py-2 text-sm aria-pressed:border-ac aria-pressed:bg-ac/10 aria-pressed:font-semibold"
                >
                  {h / 24} วัน
                </button>
              ))}
            </div>
          </fieldset>

          <label className="mt-4 block text-sm font-semibold">
            ราคาเริ่มต้น
            <input
              type="number"
              inputMode="numeric"
              min={1000}
              step={1000}
              value={startPrice}
              onChange={(e) => setStartPrice(Math.round(Number(e.target.value) || 0))}
              className="mt-1.5 block w-full rounded-xl border border-ln bg-bg px-3 py-2 font-normal tabular-nums text-tx focus:border-ac focus:outline-none"
            />
            <span className="mt-1 block text-xs font-normal text-mu">
              ราคาประกาศ {formatPrice(price)} · เริ่มต่ำจะมีคนเสนอมากขึ้น
            </span>
          </label>

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className={btnGhost}>
              ยกเลิก
            </button>
            <button type="button" onClick={submit} disabled={busy || startPrice < 1000} className={btnPrimary}>
              {busy ? "กำลังเปิด..." : "เปิดประมูล"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
