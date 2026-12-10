"use client";

import { useEffect, useState, useTransition } from "react";
import { placeBid } from "@/app/cars/[id]/actions";
import { timeLeft } from "@/lib/auctions";
import { formatPrice } from "@/lib/format";

/** "เหลือ 03:04:05", ticking; empty on the server and first render so they match. */
export function Countdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  if (now === null) return <span className="tabular-nums">&nbsp;</span>;
  const left = timeLeft(endsAt, now);
  return <span className="font-mono tabular-nums">{left ? `เหลือ ${left}` : "หมดเวลาแล้ว"}</span>;
}

/** Bid again from the list: the lowest accepted amount, or more. */
export function QuickBid({ auctionId, min, step }: { auctionId: string; min: number; step: number }) {
  const [typed, setTyped] = useState(min);
  const amount = Math.max(typed, min);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function bid() {
    setError(null);
    start(async () => {
      const res = await placeBid(auctionId, amount);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <label className="sr-only" htmlFor={`bid-${auctionId}`}>
          ราคาที่เสนอ
        </label>
        <input
          id={`bid-${auctionId}`}
          type="number"
          inputMode="numeric"
          min={min}
          step={step}
          value={amount}
          onChange={(e) => setTyped(Math.round(Number(e.target.value) || 0))}
          className="min-w-0 flex-1 rounded-xl border border-ln bg-bg px-3 py-1.5 text-sm tabular-nums text-tx focus:border-ac focus:outline-none"
        />
        <button
          type="button"
          onClick={bid}
          disabled={busy}
          className="btn shrink-0 rounded-xl bg-ac px-3 py-1.5 text-sm font-semibold text-on disabled:opacity-50"
        >
          {busy ? "กำลังเสนอ..." : `เสนอ ${formatPrice(amount)}`}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
