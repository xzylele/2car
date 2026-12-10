import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { type Auction, nextMinBid } from "@/lib/auctions";
import { type Car, carTitle, sortedImages } from "@/lib/cars";
import { formatNumber, formatPrice } from "@/lib/format";
import { carImageUrl } from "@/lib/supabase/env";
import { Countdown, QuickBid } from "./quick-bid";

export const metadata: Metadata = { title: "ประมูลของฉัน" };

const closeFmt = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

/** Server time, read once the data is loaded. */
const requestTime = () => Date.now();

type AuctionCar = Pick<Car, "id" | "year" | "model" | "sub_model" | "brands" | "car_images" | "price">;
type Row = Auction & { cars: AuctionCar | null };
type Mine = { auction: Row; myTop: number; lastAt: string };

export default function MyBidsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">ประมูลของฉัน</h1>
      <p className="mt-1 text-mu">รถทุกคันที่คุณเคยเสนอราคา ดูว่ายังเสนอสูงสุดอยู่ไหม และเสนอเพิ่มได้จากหน้านี้</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-sf" />}>
          <MyBids />
        </Suspense>
      </div>
    </div>
  );
}

async function MyBids() {
  const { supabase, user } = await requireUser("/my/bids");
  // RLS: only my own bids come back (0025_auctions.sql).
  const { data: bids, error } = await supabase
    .from("auction_bids")
    .select("auction_id, amount, created_at")
    .eq("bidder_id", user.id)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    return <Empty>ยังเปิดหน้านี้ไม่ได้ ลองใหม่ภายหลัง</Empty>;
  }

  const mine = new Map<string, { myTop: number; lastAt: string }>();
  for (const b of (bids ?? []) as { auction_id: string; amount: number; created_at: string }[]) {
    const m = mine.get(b.auction_id);
    if (!m) mine.set(b.auction_id, { myTop: b.amount, lastAt: b.created_at });
    else if (b.amount > m.myTop) m.myTop = b.amount;
  }
  if (mine.size === 0) {
    return (
      <Empty>
        ยังไม่เคยเสนอราคา —{" "}
        <Link href="/cars?auction=1" className="font-semibold text-ac2 hover:underline dark:text-ac">
          ดูรถที่กำลังประมูล
        </Link>
      </Empty>
    );
  }

  const ids = [...mine.keys()];
  const [{ data: auctions }, { data: chats }] = await Promise.all([
    supabase
      .from("auctions")
      .select(
        "id, car_id, seller_id, start_price, min_increment, current_price, bid_count, ends_at, status, created_at, cars(id, year, model, sub_model, price, brands(name), car_images(storage_path, sort_order))",
      )
      .in("id", ids),
    // Won auctions link to the chat that accepting opened.
    supabase.from("conversations").select("id, car_id").eq("buyer_id", user.id),
  ]);
  const chatByCar = new Map(((chats ?? []) as { id: string; car_id: string | null }[]).map((c) => [c.car_id, c.id]));

  const now = requestTime();
  const rows: Mine[] = ((auctions ?? []) as unknown as Row[])
    .filter((a) => a.cars)
    .map((a) => ({ auction: a, ...mine.get(a.id)! }));
  const isLive = (a: Auction) => a.status === "open" && Date.parse(a.ends_at) > now;
  const live = rows.filter((r) => isLive(r.auction)).sort((a, b) => a.auction.ends_at.localeCompare(b.auction.ends_at));
  const done = rows.filter((r) => !isLive(r.auction)).sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  const outbid = live.filter((r) => r.myTop !== r.auction.current_price).length;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="flex items-baseline gap-2 text-lg font-bold">
          กำลังประมูล <span className="text-sm font-normal text-mu">{formatNumber(live.length)} คัน</span>
        </h2>
        {outbid > 0 && (
          <p className="mt-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-800 dark:text-red-300">
            มีคนเสนอสูงกว่าคุณ {formatNumber(outbid)} คัน เสนอใหม่ได้ก่อนหมดเวลา
          </p>
        )}
        {live.length === 0 ? (
          <p className="mt-3 text-sm text-mu">
            ไม่มีประมูลที่ยังเปิดอยู่ —{" "}
            <Link href="/cars?auction=1" className="font-semibold text-ac2 hover:underline dark:text-ac">
              ดูรถที่กำลังประมูล
            </Link>
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {live.map((r) => (
              <BidCard key={r.auction.id} row={r} live chatId={null} />
            ))}
          </ul>
        )}
      </section>

      {done.length > 0 && (
        <section>
          <h2 className="flex items-baseline gap-2 text-lg font-bold">
            จบแล้ว <span className="text-sm font-normal text-mu">{formatNumber(done.length)} คัน</span>
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {done.map((r) => (
              <BidCard key={r.auction.id} row={r} live={false} chatId={chatByCar.get(r.auction.car_id) ?? null} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function BidCard({ row, live, chatId }: { row: Mine; live: boolean; chatId: string | null }) {
  const { auction: a, myTop } = row;
  const car = a.cars!;
  const cover = sortedImages(car)[0];
  const title = carTitle(car);
  const lead = myTop === a.current_price;

  const [tone, text] = live
    ? lead
      ? (["ok", "คุณเสนอสูงสุดอยู่"] as const)
      : (["bad", "มีคนเสนอสูงกว่าคุณ"] as const)
    : a.status === "accepted"
      ? lead
        ? (["ok", "คุณชนะประมูล"] as const)
        : (["mute", "ผู้ขายรับราคาคนอื่น"] as const)
      : a.status === "cancelled"
        ? (["mute", "ประมูลถูกยกเลิก"] as const)
        : lead
          ? (["wait", "คุณเสนอสูงสุด รอผู้ขายตอบรับ"] as const)
          : (["mute", "ไม่ชนะ"] as const);
  const toneClass = {
    ok: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
    bad: "bg-red-500/15 text-red-800 dark:text-red-300",
    wait: "bg-ac/15 text-tx",
    mute: "bg-sf text-mu",
  }[tone];

  return (
    <li className="rounded-2xl border border-ln bg-card p-3">
      <div className="flex gap-3">
        <Link href={`/cars/${car.id}`} className="relative block size-20 shrink-0 overflow-hidden rounded-xl bg-sf">
          {cover && (
            <Image src={carImageUrl(cover.storage_path)} alt={title} fill sizes="80px" className="object-cover" />
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/cars/${car.id}`} className="line-clamp-1 font-semibold hover:text-ac2">
            {title}
          </Link>
          <p className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneClass}`}>{text}</p>
          <dl className="mt-1.5 grid grid-cols-2 gap-x-3 text-xs">
            <dt className="text-mu">ราคาสูงสุด</dt>
            <dd className="text-right font-semibold tabular-nums">{formatPrice(a.current_price ?? a.start_price)}</dd>
            <dt className="text-mu">คุณเสนอ</dt>
            <dd className="text-right tabular-nums">{formatPrice(myTop)}</dd>
            <dt className="text-mu">{live ? "ปิด" : "ปิดเมื่อ"}</dt>
            <dd className="text-right">
              {live ? <Countdown endsAt={a.ends_at} /> : closeFmt.format(new Date(a.ends_at))}
            </dd>
          </dl>
        </div>
      </div>
      {live && !lead && <QuickBid auctionId={a.id} min={nextMinBid(a)} step={a.min_increment} />}
      {!live && a.status === "accepted" && lead && chatId && (
        <Link
          href={`/messages/${chatId}`}
          className="btn mt-3 block rounded-xl bg-ac px-3 py-2 text-center text-sm font-semibold text-on"
        >
          คุยกับผู้ขายต่อในแชท
        </Link>
      )}
    </li>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-ln bg-card p-10 text-center text-mu">{children}</div>;
}
