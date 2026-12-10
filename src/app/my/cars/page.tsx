import { Notice } from "@/components/notice";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { type Car, type CarStatus, carTitle, sortedImages, statusLabel } from "@/lib/cars";
import { formatMileage, formatNumber, formatPrice } from "@/lib/format";
import {
  BUMP_HOURS,
  type CarStats,
  type DailyRow,
  STATS_DAYS,
  bangkokDay,
  buildStats,
  listingTips,
} from "@/lib/seller-stats";
import { getSellerRating } from "@/lib/reviews";
import { sellerBadges } from "@/lib/seller-badges";
import { getSellerTrust } from "@/lib/seller-trust";
import { carImageUrl } from "@/lib/supabase/env";
import { matchCar } from "@/lib/wanted";
import { HandIcon } from "@/components/icons";
import { BadgeIcon, SellerBadge } from "@/components/seller-trust";
import { setCarStatus } from "./actions";
import { BumpButton } from "./bump-button";
import { RenewButton } from "./renew-button";
import { DeleteCarButton } from "./delete-button";
import { type PricePlan, PricePlanButton } from "./price-plan-button";
import { AuctionButton, type MyAuction } from "./auction-button";
import { FeaturedButton } from "./featured-button";
import { type BuyerOption, SoldButton } from "./sold-button";

export const metadata: Metadata = { title: "ประกาศของฉัน" };

const statusStyle: Record<CarStatus, string> = {
  draft: "bg-sf text-tx",
  active: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  reserved: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  sold: "bg-inv text-invtx",
};

type MyCar = Car & { hidden_at?: string | null; hidden_reason?: string | null };

const DAY_MS = 86_400_000;
/** Server time, read after the user and data are loaded. */
const requestTime = () => Date.now();
/** Renewal opens this many days before a listing expires (renew_car in 0014_listing_expiry.sql). */
const RENEW_WINDOW_DAYS = 7;
const shortDate = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric" });
const dayMonth = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
const hourMinute = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });

/** Expiry of a listing that is on sale: null for drafts, sold or hidden cars, or before 0014 ran. */
function expiryOf(car: MyCar, now: Date) {
  if (!car.expires_at || car.hidden_at || (car.status !== "active" && car.status !== "reserved")) return null;
  const at = new Date(car.expires_at);
  const daysLeft = Math.ceil((at.getTime() - now.getTime()) / DAY_MS);
  return { at, daysLeft, expired: at <= now, renewable: daysLeft <= RENEW_WINDOW_DAYS };
}

export default function MyCarsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">ประกาศของฉัน</h1>
        <Link href="/sell" className="rounded-xl bg-ac px-4 py-2 text-sm font-medium text-on hover:brightness-105">
          + ลงขายรถ
        </Link>
      </div>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-2xl bg-sf" />}>
        <MyCarList />
      </Suspense>
      <Suspense fallback={null}>
        <WantedFits />
      </Suspense>
      <Suspense fallback={null}>
        <MyBadges />
      </Suspense>
    </div>
  );
}

async function MyCarList() {
  const { supabase, user } = await requireUser("/my/cars");
  const now = new Date();
  const [carsRes, statsRes, favRes, chatRes, buyersRes, salesRes, plansRes, featReqRes, auctionsRes] = await Promise.all([
    supabase
      .from("cars")
      // "*" also returns hidden_at, listed_at, bumped_at... once their migrations are applied.
      .select("*, brands(name, slug), car_images(storage_path, sort_order)")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false }),
    // RLS only returns rows for this seller's cars.
    supabase
      .from("car_daily_stats")
      .select("car_id, day, views, phone, line")
      .gte("day", bangkokDay(-(STATS_DAYS - 1), now)),
    supabase.rpc("my_car_favorite_counts"),
    // Chats about my cars started in the window (empty chats don't count).
    supabase
      .from("conversations")
      .select("car_id")
      .eq("seller_id", user.id)
      .not("last_message_at", "is", null)
      .gte("created_at", new Date(now.getTime() - STATS_DAYS * 86_400_000).toISOString()),
    // Everyone who chatted about my cars: the choices for "sold to".
    supabase
      .from("conversations")
      .select("id, car_id, last_message_at, buyer:profiles!conversations_buyer_id_fkey(display_name, avatar_path)")
      .eq("seller_id", user.id)
      .not("last_message_at", "is", null)
      .order("last_message_at", { ascending: false })
      .limit(500),
    // Recorded buyers and whether they reviewed (0012_reviews.sql; empty before that).
    supabase.from("sales").select("conversation_id, car_id, reviews(id)").eq("seller_id", user.id),
    // Automatic price drops (0016_seller_tools.sql; empty before that). RLS: my cars only.
    supabase.from("price_plans").select("car_id, step, every_days, floor_price, next_at, drops"),
    // Featured requests waiting for an admin (0023_featured_requests.sql; error before that).
    supabase.from("featured_requests").select("id, car_id, days").eq("seller_id", user.id).eq("status", "pending"),
    // Running auctions, and ended ones with bids still to accept (0025_auctions.sql; error before that).
    supabase
      .from("auctions")
      .select("id, car_id, status, current_price, bid_count, ends_at")
      .eq("seller_id", user.id)
      .in("status", ["open", "ended"])
      .order("created_at", { ascending: false }),
  ]);
  if (carsRes.error) throw new Error(carsRes.error.message);

  const cars = (carsRes.data ?? []) as unknown as MyCar[];

  if (cars.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-ln bg-card p-10 text-center">
        <p className="font-medium text-tx">คุณยังไม่มีประกาศ</p>
        <Link href="/sell" className="mt-3 inline-block text-sm font-medium text-ac2 hover:underline">
          ลงขายรถคันแรก
        </Link>
      </div>
    );
  }

  // Missing table/function means 0006_seller_stats.sql has not been run yet: list without stats.
  const statsReady = !statsRes.error && !favRes.error;
  const favorites = new Map(
    ((favRes.data ?? []) as { car_id: string; favorites: number }[]).map((r) => [r.car_id, Number(r.favorites)]),
  );
  const stats = statsReady
    ? buildStats(cars.map((c) => c.id), (statsRes.data ?? []) as DailyRow[], favorites, now)
    : new Map<string, CarStats>();
  // Without 0008_chat.sql the query fails and chats simply stay 0.
  for (const { car_id } of (chatRes.data ?? []) as { car_id: string | null }[]) {
    const st = car_id ? stats.get(car_id) : undefined;
    if (st) st.chats += 1;
  }

  type BuyerRow = {
    id: string;
    car_id: string | null;
    last_message_at: string | null;
    buyer: { display_name: string | null; avatar_path: string | null } | null;
  };
  const buyers = new Map<string, BuyerOption[]>();
  for (const b of (buyersRes.data ?? []) as unknown as BuyerRow[]) {
    if (!b.car_id) continue;
    const list = buyers.get(b.car_id) ?? [];
    list.push({
      conversationId: b.id,
      name: b.buyer?.display_name?.trim() || "ไม่ระบุชื่อ",
      avatarPath: b.buyer?.avatar_path ?? null,
      lastAt: b.last_message_at,
    });
    buyers.set(b.car_id, list);
  }
  const salesReady = !salesRes.error;
  const sales = new Map(
    ((salesRes.data ?? []) as unknown as { conversation_id: string; car_id: string | null; reviews: unknown }[])
      .filter((r) => r.car_id)
      .map((r) => [
        r.car_id as string,
        { soldTo: r.conversation_id, reviewed: Array.isArray(r.reviews) ? r.reviews.length > 0 : !!r.reviews },
      ]),
  );

  const plansReady = !plansRes.error;
  const plans = new Map(
    ((plansRes.data ?? []) as (PricePlan & { car_id: string })[]).map(({ car_id, ...p }) => [car_id, p]),
  );

  const auctionsReady = !auctionsRes.error;
  const auctions = new Map<string, MyAuction>();
  for (const a of (auctionsRes.data ?? []) as {
    id: string;
    car_id: string;
    status: "open" | "ended";
    current_price: number | null;
    bid_count: number;
    ends_at: string;
  }[]) {
    const ends = new Date(a.ends_at);
    // An ended auction is worth showing only with a bid, for 3 days.
    if (a.status === "ended" && (a.bid_count === 0 || ends.getTime() < now.getTime() - 3 * DAY_MS)) continue;
    if (!auctions.has(a.car_id)) auctions.set(a.car_id, { ...a, endsLabel: `${dayMonth.format(ends)} ${hourMinute.format(ends)}` });
  }

  const featuredReady = !featReqRes.error;
  const featuredRequests = new Map(
    ((featReqRes.data ?? []) as { id: string; car_id: string; days: number }[]).map((r) => [r.car_id, r]),
  );

  const expiries = cars.map((c) => expiryOf(c, now));
  const expiredCount = expiries.filter((e) => e?.expired).length;
  const expiringCount = expiries.filter((e) => e && !e.expired && e.renewable).length;
  const live = expiries.filter((e) => e && !e.expired).length;
  const all = [...stats.values()];
  const sum = (f: (s: CarStats) => number) => all.reduce((n, s) => n + f(s), 0);

  return (
    <>
      {statsReady ? (
        <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5" aria-label={`สรุป ${STATS_DAYS} วันล่าสุด`}>
          <Tile label={`เข้าชม ${STATS_DAYS} วัน`} value={sum((s) => s.views)} />
          <Tile label={`กดโทร / LINE ${STATS_DAYS} วัน`} value={sum((s) => s.phone + s.line)} accent />
          <Tile label={`แชทใหม่ ${STATS_DAYS} วัน`} value={sum((s) => s.chats)} accent href="/messages" />
          <Tile label="คนบันทึกรถของคุณ" value={sum((s) => s.favorites)} />
          <Tile label="ประกาศที่เปิดขาย" value={live} suffix={` / ${cars.length}`} className="col-span-2 md:col-span-1" />
        </section>
      ) : (
        <p className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          สถิติยังใช้งานไม่ได้: ต้องรันไฟล์ <code>supabase/migrations/0006_seller_stats.sql</code> ใน Supabase ก่อน
        </p>
      )}

      {(expiredCount > 0 || expiringCount > 0) && (
        <Notice
          tone="warning"
          icon="clock"
          className="mt-6"
          title={expiredCount > 0 ? `ประกาศหมดอายุ ${formatNumber(expiredCount)} คัน` : undefined}
        >
          {expiredCount > 0 && <>ผู้ซื้อจะค้นหาไม่เจอจนกว่าคุณจะต่ออายุ </>}
          {expiringCount > 0 && <>มี {formatNumber(expiringCount)} คันที่จะหมดอายุภายใน 7 วัน </>}
          กด &ldquo;ต่ออายุ&rdquo; ที่ประกาศด้านล่างได้เลย
        </Notice>
      )}

      <ul className="mt-6 space-y-3">
        {cars.map((car) => (
          <CarRow
            key={car.id}
            car={car}
            stats={stats.get(car.id)}
            now={now}
            plan={plansReady ? (plans.get(car.id) ?? null) : undefined}
            featuredRequest={featuredReady ? (featuredRequests.get(car.id) ?? null) : undefined}
            auction={auctionsReady ? (auctions.get(car.id) ?? null) : undefined}
            sold={salesReady ? { buyers: buyers.get(car.id) ?? [], ...(sales.get(car.id) ?? { soldTo: null, reviewed: false }) } : null}
          />
        ))}
      </ul>
    </>
  );
}

/** "Buyers are looking for cars like yours": open wanted ads that one of my live cars fits. */
async function WantedFits() {
  const { supabase, user } = await requireUser("/my/cars");
  const nowIso = new Date(requestTime()).toISOString();
  const [ads, cars] = await Promise.all([
    supabase
      .from("wanted_ads")
      .select("id, user_id, brand_id, model, body_type, max_price, brands(slug)")
      .eq("status", "open")
      .is("hidden_at", null)
      .gt("expires_at", nowIso)
      .neq("user_id", user.id)
      .limit(500),
    supabase
      .from("cars")
      .select("brand_id, model, sub_model, year, price, mileage, transmission, fuel, body_type, province, brands(slug)")
      .eq("seller_id", user.id)
      .in("status", ["active", "reserved"])
      .is("hidden_at", null)
      .gt("expires_at", nowIso),
  ]);
  // Missing table (0019 not run) or nothing to match: show nothing.
  if (ads.error || !ads.data?.length || !cars.data?.length) return null;
  type Ad = Parameters<typeof matchCar>[0];
  type MyCar = Parameters<typeof matchCar>[1];
  const fits = (ads.data as unknown as Ad[]).filter((ad) => (cars.data as unknown as MyCar[]).some((c) => matchCar(ad, c).ok)).length;
  if (fits === 0) return null;
  return (
    <Link
      href="/wanted?match=mine"
      className="lift mt-6 flex items-center gap-4 rounded-3xl border border-ac/40 bg-ac/10 p-5 hover:border-ac"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ac text-on">
        <HandIcon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-tx">มีคนกำลังหารถแบบของคุณ {fits} ประกาศ</span>
        <span className="block text-sm text-mu">ดูประกาศขอซื้อที่ตรงกับรถของคุณ แล้วกดเสนอรถผ่านแชทได้เลย</span>
      </span>
      <span className="text-sm font-semibold text-ac2 dark:text-ac">ดู →</span>
    </Link>
  );
}

/** Badges the seller has, and how far they are from the others. */
async function MyBadges() {
  const { supabase, user } = await requireUser("/my/cars");
  const [trust, rating, profileRes] = await Promise.all([
    getSellerTrust(user.id),
    getSellerRating(user.id),
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
  ]);
  if (!trust) return null;
  const hasShop = !!(profileRes.data as { shop_slug?: string | null } | null)?.shop_slug;
  const badges = sellerBadges(trust, rating, hasShop, requestTime());
  const earned = badges.filter((b) => b.earned);
  const next = badges.filter((b) => !b.earned);

  return (
    <section className="mt-8 rounded-3xl border border-ln bg-card p-5" aria-labelledby="my-badges">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="my-badges" className="font-semibold text-tx">
          ป้ายผู้ขายของคุณ
        </h2>
        <p className="text-xs text-mu">ผู้ซื้อเห็นป้ายเหล่านี้ที่หน้ารถและหน้าผู้ขาย</p>
      </div>
      {earned.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {earned.map((b) => (
            <li key={b.key}>
              <SellerBadge badge={b} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-mu">ยังไม่มีป้าย ลองทำตามด้านล่างเพื่อให้ผู้ซื้อไว้ใจมากขึ้น</p>
      )}
      {next.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {next.map((b) => (
            <li key={b.key} className="flex gap-3 rounded-2xl bg-sf p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-card text-mu">
                <BadgeIcon badge={b.key} className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-tx">{b.label}</p>
                <p className="mt-0.5 text-xs text-mu">
                  {b.how}
                  {b.key === "shop" && (
                    <>
                      {" "}
                      <Link href="/my/profile#shop" className="font-medium text-ac2 hover:underline dark:text-ac">
                        ตั้งหน้าร้าน →
                      </Link>
                    </>
                  )}
                </p>
                {b.progress !== undefined && (
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className="h-1.5 flex-1 overflow-hidden rounded-full bg-card"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(b.progress * 100)}
                      aria-label={b.label}
                    >
                      <span
                        className="block h-full rounded-full bg-ac2 dark:bg-ac"
                        style={{ width: `${Math.round(b.progress * 100)}%` }}
                      />
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-mu">{b.progressLabel}</span>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Tile({
  label,
  value,
  suffix,
  accent,
  href,
  className = "",
}: {
  label: string;
  value: number;
  suffix?: string;
  accent?: boolean;
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <p className="text-xs text-mu">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold ${accent ? "text-ac2 dark:text-ac" : "text-tx"}`}>
        {formatNumber(value)}
        {suffix && <span className="text-base font-medium text-mu">{suffix}</span>}
      </p>
    </>
  );
  const cls = `rounded-2xl border border-ln bg-card p-4 ${className}`;
  return href ? (
    <Link href={href} className={`lift block ${cls}`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function waitLabel(car: MyCar, now: Date) {
  if (!car.bumped_at) return null;
  const ms = new Date(car.bumped_at).getTime() + BUMP_HOURS * 3600_000 - now.getTime();
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3600_000);
  return h >= 1 ? `${h} ชม.` : `${Math.max(1, Math.ceil(ms / 60_000))} นาที`;
}

type SoldInfo = { buyers: BuyerOption[]; soldTo: string | null; reviewed: boolean };

function CarRow({
  car,
  stats,
  now,
  plan,
  featuredRequest,
  auction,
  sold,
}: {
  car: MyCar;
  stats?: CarStats;
  now: Date;
  /** undefined: price plans are not set up yet (before 0016). */
  plan: PricePlan | null | undefined;
  /** undefined: featured requests are not set up yet (before 0023). */
  featuredRequest: { id: string; days: number } | null | undefined;
  /** undefined: auctions are not set up yet (before 0025). */
  auction: MyAuction | null | undefined;
  sold: SoldInfo | null;
}) {
  const cover = sortedImages(car)[0];
  const title = carTitle(car);
  const expiry = expiryOf(car, now);
  const live = (car.status === "active" || car.status === "reserved") && !car.hidden_at && !expiry?.expired;
  const tips = listingTips(car, stats, now);
  const featuredUntil = car.featured_until ? new Date(car.featured_until) : null;

  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-ln bg-card p-4 sm:flex-row">
      <Link href={`/cars/${car.id}`} className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-sf sm:w-40">
        {cover && <Image src={carImageUrl(cover.storage_path)} alt={title} fill sizes="160px" className="object-cover" />}
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusStyle[car.status]}`}>
            {statusLabel[car.status]}
          </span>
          <span className="text-xs text-mu">เข้าชมทั้งหมด {formatNumber(car.view_count)} ครั้ง</span>
        </div>
        <Link href={`/cars/${car.id}`} className="mt-1 block truncate font-semibold hover:text-ac2">
          {title}
        </Link>
        <p className="text-sm text-mu">
          {formatPrice(car.price)} · {formatMileage(car.mileage)}
        </p>
        {car.hidden_at && (
          <p className="mt-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            ประกาศนี้ถูกซ่อนโดยทีมงาน: {car.hidden_reason ?? "ไม่เป็นไปตามกฎ"} — ผู้ซื้อจะมองไม่เห็นจนกว่าทีมงานจะตรวจสอบอีกครั้ง
          </p>
        )}
        {expiry &&
          (expiry.renewable ? (
            <div
              className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm ${
                expiry.expired
                  ? "bg-red-500/10 text-red-700 dark:text-red-300"
                  : "bg-amber-500/15 text-amber-900 dark:text-amber-200"
              }`}
            >
              <span>
                {expiry.expired
                  ? `หมดอายุแล้วเมื่อ ${shortDate.format(expiry.at)} — ไม่แสดงในการค้นหา`
                  : `จะหมดอายุใน ${expiry.daysLeft} วัน (${shortDate.format(expiry.at)})`}
              </span>
              <RenewButton carId={car.id} expired={expiry.expired} />
            </div>
          ) : (
            <p className="mt-1 text-xs text-mu">แสดงถึง {shortDate.format(expiry.at)}</p>
          ))}

        {stats && (
          <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-2">
            <Sparkline values={stats.daily} />
            <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <Stat label={`เข้าชม ${STATS_DAYS} วัน`} value={stats.views} />
              <Stat label="กดโทร" value={stats.phone} />
              <Stat label="กด LINE" value={stats.line} />
              <Stat label="แชท" value={stats.chats} />
              <Stat label="บันทึกไว้" value={stats.favorites} />
            </dl>
          </div>
        )}

        {tips.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {tips.map((t) => (
              <li key={t} className="flex gap-2 text-tx">
                <span aria-hidden className="text-ac2 dark:text-ac">💡</span>
                {t}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1">
          {live && stats && <BumpButton carId={car.id} waitLabel={waitLabel(car, now)} />}
          {featuredRequest !== undefined && (
            <FeaturedButton
              carId={car.id}
              title={title}
              live={live}
              featuredLabel={featuredUntil && featuredUntil > now ? dayMonth.format(featuredUntil) : null}
              canExtend={!!featuredUntil && featuredUntil.getTime() - now.getTime() <= 3 * DAY_MS}
              pending={featuredRequest}
            />
          )}
          {auction !== undefined && (
            <AuctionButton
              carId={car.id}
              title={title}
              price={car.price}
              canStart={live && car.status === "active"}
              auction={auction}
            />
          )}
          {plan !== undefined && (live || plan) && (
            <PricePlanButton
              carId={car.id}
              title={title}
              price={car.price}
              plan={plan}
              nextLabel={plan ? dayMonth.format(new Date(plan.next_at)) : null}
            />
          )}
          {sold && (
            <SoldButton
              carId={car.id}
              title={title}
              buyers={sold.buyers}
              soldTo={sold.soldTo}
              isSold={car.status === "sold"}
              reviewed={sold.reviewed}
            />
          )}
          {(["active", "reserved", "sold"] as const)
            .filter((s) => s !== car.status && !(sold && s === "sold"))
            .map((s) => (
              <form key={s} action={setCarStatus.bind(null, car.id, s)}>
                <button type="submit" className="rounded-lg border border-ln px-3 py-1.5 text-sm hover:bg-sf">
                  {s === "active" ? "เปิดขายอีกครั้ง" : `ตั้งเป็น${statusLabel[s]}`}
                </button>
              </form>
            ))}
          {car.status !== "sold" && (
            <Link
              href={`/my/cars/${car.id}/condition`}
              className={`rounded-lg px-3 py-1.5 text-sm ${
                car.condition ? "border border-ln hover:bg-sf" : "bg-ac/10 font-medium text-ac2 hover:bg-ac/15 dark:text-ac"
              }`}
            >
              {car.condition ? "📋 สภาพรถ" : "📋 เพิ่มข้อมูลสภาพรถ"}
            </Link>
          )}
          <Link href={`/my/cars/${car.id}/edit`} className="rounded-lg px-3 py-1.5 text-sm text-ac2 hover:bg-sf">
            แก้ไข
          </Link>
          <DeleteCarButton carId={car.id} title={title} />
        </div>
      </div>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-mu">{label}</dt>
      <dd className="font-semibold text-tx">{formatNumber(value)}</dd>
    </div>
  );
}

// 14 small bars, one per day (oldest on the left).
function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const w = 6;
  const gap = 3;
  const h = 32;
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <svg
      width={values.length * (w + gap) - gap}
      height={h}
      role="img"
      aria-label={`ยอดเข้าชม ${values.length} วันล่าสุด รวม ${total} ครั้ง วันนี้ ${values.at(-1) ?? 0} ครั้ง`}
      className="shrink-0"
    >
      {values.map((v, i) => {
        const bh = v === 0 ? 2 : Math.max(3, Math.round((v / max) * h));
        return (
          <rect
            key={i}
            x={i * (w + gap)}
            y={h - bh}
            width={w}
            height={bh}
            rx={1.5}
            className={v === 0 ? "fill-ln" : i === values.length - 1 ? "fill-ac" : "fill-ac/60"}
          />
        );
      })}
    </svg>
  );
}
