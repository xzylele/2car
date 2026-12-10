"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { acceptTopBid, cancelAuction, placeBid } from "@/app/cars/[id]/actions";
import { type Auction, type AuctionBid, nextMinBid, timeLeft } from "@/lib/auctions";
import { formatNumber, formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "./dialog";

const timeFmt = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

/** The clock, ticking each second; null on the server and the first render (so they match). */
function useNow(active: boolean) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [active]);
  return now;
}

/**
 * The auction box on a car page: top price, countdown, bid form and history.
 * `viewer`: "anon" (not signed in), "seller" (this car's seller) or "bidder".
 */
export function AuctionPanel({
  auction,
  history,
  viewer,
  loginHref,
}: {
  auction: Auction;
  history: AuctionBid[];
  viewer: "anon" | "seller" | "bidder";
  loginHref: string;
}) {
  const router = useRouter();
  const open = auction.status === "open";
  const now = useNow(open);
  const left = open && now !== null ? timeLeft(auction.ends_at, now) : null;
  // Before the clock starts, trust the server: still open.
  const live = open && (now === null || left !== null);
  const min = nextMinBid(auction);
  const [typed, setAmount] = useState(min);
  // Someone else bid: never offer less than the new minimum.
  const amount = Math.max(typed, min);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, start] = useTransition();
  const acceptRef = useRef<HTMLDialogElement>(null);
  const top = history[0];
  const iLead = !!top?.is_me;

  // New bids from others show up without a reload.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`auction-${auction.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "auctions", filter: `id=eq.${auction.id}` },
        () => router.refresh(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [auction.id, router]);

  function bid() {
    setError(null);
    setDone(false);
    start(async () => {
      const res = await placeBid(auction.id, amount);
      if (res.ok) setDone(true);
      else setError(res.error);
    });
  }

  return (
    <section className="mt-4 overflow-hidden rounded-2xl border-[1.5px] border-ac/60 bg-ac/[0.06]" aria-label="ประมูลขายด่วน">
      <div className="flex items-center justify-between gap-2 bg-ac px-4 py-2 text-on">
        <span className="flex items-center gap-1.5 text-sm font-bold">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10M16 16l6-6M8 8l6-6M9 7l8 8M21 11l-8-8" />
          </svg>
          ประมูลขายด่วน
        </span>
        <span className="font-mono text-sm font-semibold tabular-nums" aria-live="off">
          {live ? (left ? `เหลือ ${left}` : "\u00a0") : auction.status === "accepted" ? "ผู้ขายรับราคาแล้ว" : "ปิดประมูลแล้ว"}
        </span>
      </div>

      <div className="p-4">
        <p className="text-xs text-mu">{auction.current_price != null ? "ราคาสูงสุดตอนนี้" : "ราคาเริ่มต้น"}</p>
        <p className="font-display text-2xl font-bold text-tx">{formatPrice(auction.current_price ?? auction.start_price)}</p>
        <p className="mt-0.5 text-xs text-mu">
          {auction.bid_count > 0 ? `${formatNumber(auction.bid_count)} ราคา` : "ยังไม่มีคนเสนอ"} · ปิด{" "}
          {timeFmt.format(new Date(auction.ends_at))}
        </p>

        {viewer === "bidder" && iLead && live && (
          <p className="mt-3 rounded-xl bg-emerald-500/15 px-3 py-2 text-sm font-medium text-emerald-800 dark:text-emerald-300">
            คุณเสนอสูงสุดอยู่ตอนนี้
          </p>
        )}
        {viewer === "bidder" && iLead && !live && auction.status !== "accepted" && (
          <p className="mt-3 rounded-xl bg-sf px-3 py-2 text-sm text-tx">คุณเสนอสูงสุด รอผู้ขายตอบรับ</p>
        )}

        {live && viewer === "bidder" && (
          <div className="mt-3">
            <label className="block text-sm font-semibold" htmlFor="bid-amount">
              ราคาที่เสนอ <span className="font-normal text-mu">(อย่างน้อย {formatPrice(min)})</span>
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="bid-amount"
                type="number"
                inputMode="numeric"
                min={min}
                step={auction.min_increment}
                value={amount}
                onChange={(e) => setAmount(Math.round(Number(e.target.value) || 0))}
                className="min-w-0 flex-1 rounded-xl border border-ln bg-bg px-3 py-2 tabular-nums text-tx focus:border-ac focus:outline-none"
              />
              <button
                type="button"
                onClick={bid}
                disabled={busy || amount < min}
                className="btn shrink-0 rounded-xl bg-ac px-4 py-2 font-semibold text-on disabled:opacity-50"
              >
                {busy ? "กำลังเสนอ..." : "เสนอราคา"}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[1000, 5000, 10000].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setAmount(Math.max(min, amount) + step)}
                  className="rounded-full border border-ln px-2.5 py-0.5 text-xs text-tx hover:bg-sf"
                >
                  +{formatNumber(step)}
                </button>
              ))}
            </div>
            {error && (
              <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
            {done && !error && (
              <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
                เสนอราคาแล้ว ·{" "}
                <Link href="/my/bids" className="font-semibold underline-offset-2 hover:underline">
                  ดูประมูลของฉัน
                </Link>
              </p>
            )}
            <p className="mt-2 text-xs text-mu">
              เสนอช่วง 5 นาทีสุดท้ายจะต่อเวลาอีก 5 นาที · ผู้ขายเลือกรับราคาเองและคุยต่อในแชท ราคาที่เสนอยังไม่ใช่สัญญาซื้อขาย
            </p>
          </div>
        )}

        {live && viewer === "anon" && (
          <Link href={loginHref} className="btn mt-3 block rounded-xl bg-ac px-4 py-2.5 text-center font-semibold text-on">
            เข้าสู่ระบบเพื่อเสนอราคา
          </Link>
        )}

        {viewer === "seller" && (open || auction.status === "ended") && (
          <div className="mt-3 flex flex-wrap gap-2">
            {top ? (
              <>
                <button
                  type="button"
                  onClick={() => acceptRef.current?.showModal()}
                  disabled={busy}
                  className="btn flex-1 rounded-xl bg-ac px-4 py-2.5 font-semibold text-on disabled:opacity-50"
                >
                  รับราคา {formatPrice(top.amount)}
                </button>
                <ConfirmDialog
                  dialogRef={acceptRef}
                  title={`รับราคา ${formatPrice(top.amount)}?`}
                  confirmLabel="รับราคา"
                  icon="check"
                  danger={false}
                  onConfirm={() =>
                    start(async () => {
                      const res = await acceptTopBid(auction.id);
                      if (res && !res.ok) setError(res.error);
                    })
                  }
                >
                  ประมูลจะปิดทันที ประกาศจะเปลี่ยนเป็น &ldquo;ติดจอง&rdquo; และเปิดแชทกับ
                  {top.bidder_name ? ` ${top.bidder_name}` : "ผู้เสนอสูงสุด"} ให้คุยนัดดูรถต่อ
                </ConfirmDialog>
              </>
            ) : (
              open && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    start(async () => {
                      const res = await cancelAuction(auction.id);
                      if (!res.ok) setError(res.error);
                    })
                  }
                  className="rounded-xl border border-ln px-4 py-2 text-sm hover:bg-sf disabled:opacity-50"
                >
                  ยกเลิกประมูล
                </button>
              )
            )}
            {error && <p className="w-full text-sm text-red-600 dark:text-red-400">{error}</p>}
          </div>
        )}

        {history.length > 0 && (
          <details className="group mt-4 border-t border-ln pt-3" open={viewer === "seller"}>
            <summary className="cursor-pointer list-none text-sm font-semibold text-tx">
              ประวัติการเสนอราคา <span className="font-normal text-mu">({history.length})</span>
              <span className="float-right text-mu transition group-open:rotate-180" aria-hidden>
                ▾
              </span>
            </summary>
            <ol className="mt-2 space-y-1 text-sm">
              {history.map((b, i) => (
                <li key={`${b.created_at}-${i}`} className="flex items-baseline justify-between gap-3">
                  <span className={b.is_me ? "font-semibold text-ac2 dark:text-ac" : "text-tx"}>
                    {b.is_me ? "คุณ" : (b.bidder_name ?? `ผู้เสนอ ${b.bidder_no}`)}
                  </span>
                  <span className="text-xs text-mu">{timeFmt.format(new Date(b.created_at))}</span>
                  <span className="ml-auto font-semibold tabular-nums">{formatPrice(b.amount)}</span>
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </section>
  );
}
