import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { CarGrid } from "@/components/car-card";
import { ChatIcon, HandIcon, PinIcon } from "@/components/icons";
import { type Car, carTitle, listCars, sortedImages } from "@/lib/cars";
import { formatNumber, formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { carImageUrl } from "@/lib/supabase/env";
import { WANTED_SELECT, type WantedAd, budgetLabel, isLive, matchCar, wantedFilters, wantedSearchHref, wantedSpecs, wantedStatusLabel, wantedTitle } from "@/lib/wanted";
import { type OfferCar, OfferForm } from "../offer-form";
import { OwnerActions } from "../owner-actions";

export const metadata: Metadata = { title: "ประกาศขอซื้อรถ" };

const requestTime = () => Date.now();
const dateFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "2-digit" });

export default function WantedAdPage({ params, searchParams }: PageProps<"/wanted/[id]">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/wanted" className="text-sm text-mu hover:text-tx">
        ← ประกาศขอซื้อทั้งหมด
      </Link>
      <Suspense fallback={<div className="mt-4 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <WantedAdView params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type OfferRow = {
  id: string;
  created_at: string;
  conversation_id: string | null;
  seller_id: string;
  cars: (Pick<Car, "id" | "model" | "sub_model" | "year" | "price" | "mileage" | "province" | "status" | "brands" | "car_images">) | null;
  profiles: { display_name: string | null; avatar_path: string | null } | null;
};

async function WantedAdView({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data }, { data: auth }] = await Promise.all([
    supabase.from("wanted_ads").select(WANTED_SELECT).eq("id", id).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  if (!data) notFound();
  const ad = data as unknown as WantedAd;
  const user = auth.user;
  const isOwner = user?.id === ad.user_id;
  const now = requestTime();
  const live = isLive(ad, now);
  const daysLeft = Math.max(0, Math.ceil((new Date(ad.expires_at).getTime() - now) / 86400000));
  const specs = wantedSpecs(ad);

  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        {sp.saved && isOwner && (
          <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
            บันทึกประกาศขอซื้อแล้ว ผู้ขายที่มีรถตรงจะเสนอรถมาทางแชท และคุณจะได้แจ้งเตือนถ้าเปิดการแจ้งเตือนไว้
          </div>
        )}

        <section className="rounded-3xl border border-ln bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ac/15 px-3 py-1 text-xs font-semibold text-ac2 dark:text-ac">
              <HandIcon className="size-3.5" />
              ต้องการซื้อ
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                live ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-sf text-mu"
              }`}
            >
              {live ? wantedStatusLabel.open : ad.status === "open" ? "หมดอายุ" : wantedStatusLabel[ad.status]}
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-bold text-tx">{wantedTitle(ad)}</h1>
          <p className="mt-1 font-display text-2xl font-bold text-ac2 dark:text-ac">{budgetLabel(ad)}</p>

          {specs.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {specs.map((s) => (
                <li key={s} className="rounded-full bg-sf px-3 py-1.5 text-sm text-tx">
                  {s}
                </li>
              ))}
            </ul>
          )}
          {ad.note && <p className="mt-4 whitespace-pre-line text-tx">{ad.note}</p>}

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ln pt-4 text-sm text-mu">
            <span className="flex items-center gap-2">
              <Avatar path={ad.profiles?.avatar_path} name={ad.profiles?.display_name} size={28} />
              <span className="font-medium text-tx">{ad.profiles?.display_name || "ผู้ใช้ 2car"}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <PinIcon className="size-4" />
              {ad.province ?? "ดูรถได้ทุกจังหวัด"}
            </span>
            <span>ลงเมื่อ {dateFmt.format(new Date(ad.created_at))}</span>
            {live && <span>เหลือ {daysLeft} วัน</span>}
            <span>{formatNumber(ad.offer_count)} ข้อเสนอ</span>
          </div>

          {isOwner && (
            <div className="mt-5 border-t border-ln pt-4">
              <OwnerActions id={ad.id} status={ad.status} live={live} />
            </div>
          )}
        </section>

        {isOwner && <OwnerOffers adId={ad.id} />}
        {isOwner && live && <SiteMatches ad={ad} />}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        {isOwner ? (
          <div className="rounded-3xl border border-ln bg-card p-5 text-sm text-mu">
            <p className="font-semibold text-tx">นี่คือประกาศของคุณ</p>
            <p className="mt-1">เมื่อผู้ขายเสนอรถ จะมีแชทใหม่เข้ามาที่ <Link href="/messages" className="font-semibold text-ac2 hover:underline dark:text-ac">ข้อความ</Link> และแสดงในรายการข้อเสนอ</p>
            <p className="mt-2">ระวังมิจฉาชีพ: อย่าโอนเงินจองก่อนเห็นรถจริงและเอกสาร</p>
          </div>
        ) : !live ? (
          <div className="rounded-3xl border border-ln bg-card p-5 text-sm text-mu">ประกาศนี้ปิดแล้ว เสนอรถไม่ได้</div>
        ) : user ? (
          <SellerOffer ad={ad} userId={user.id} now={now} />
        ) : (
          <div className="rounded-3xl border border-ln bg-card p-5">
            <p className="font-semibold text-tx">มีรถที่ตรงกับประกาศนี้?</p>
            <p className="mt-1 text-sm text-mu">เข้าสู่ระบบแล้วเลือกรถของคุณเพื่อเสนอให้ผู้ซื้อ</p>
            <Link
              href={`/login?next=${encodeURIComponent(`/wanted/${ad.id}`)}`}
              className="btn mt-4 block rounded-full bg-ac px-5 py-3 text-center text-sm font-semibold text-on"
            >
              เข้าสู่ระบบเพื่อเสนอรถ
            </Link>
          </div>
        )}
        <Link href="/wanted/new" className="block rounded-3xl border border-dashed border-ln bg-card p-5 text-sm text-mu hover:border-ac">
          <span className="font-semibold text-tx">กำลังหารถเหมือนกัน?</span> ลงประกาศขอซื้อของคุณเองฟรี →
        </Link>
      </aside>
    </div>
  );
}

/** Seller side: pick one of my live cars to offer. */
async function SellerOffer({ ad, userId, now }: { ad: WantedAd; userId: string; now: number }) {
  const supabase = await createClient();
  const [{ data: cars }, { data: mine }] = await Promise.all([
    supabase
      .from("cars")
      .select("id, brand_id, model, sub_model, year, price, mileage, transmission, fuel, body_type, province, brands(name, slug), car_images(storage_path, sort_order)")
      .eq("seller_id", userId)
      .in("status", ["active", "reserved"])
      .is("hidden_at", null)
      .gt("expires_at", new Date(now).toISOString())
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("wanted_offers").select("car_id").eq("wanted_id", ad.id).eq("seller_id", userId),
  ]);
  const offered = new Set((mine ?? []).map((o) => o.car_id as string));
  type Row = Parameters<typeof matchCar>[1] & Pick<Car, "car_images" | "brands"> & { id: string };
  const list: OfferCar[] = ((cars ?? []) as unknown as Row[])
    .map((c) => {
      const m = matchCar(ad, c);
      const cover = sortedImages(c)[0];
      return {
        id: c.id,
        title: carTitle(c),
        price: c.price,
        mileage: c.mileage,
        cover: cover ? carImageUrl(cover.storage_path) : null,
        ok: m.ok,
        misses: m.misses,
        offered: offered.has(c.id),
      };
    })
    // Best fits first.
    .sort((a, b) => Number(b.ok && !b.offered) - Number(a.ok && !a.offered) || a.misses.length - b.misses.length);

  return (
    <div className="rounded-3xl border border-ln bg-card p-5">
      <p className="flex items-center gap-2 font-semibold text-tx">
        <ChatIcon className="size-5 text-ac2 dark:text-ac" />
        เสนอรถของคุณ
      </p>
      <p className="mt-1 text-sm text-mu">เลือกรถที่กำลังขาย ระบบจะเปิดแชทกับผู้ซื้อและส่งรถคันนั้นไปให้ดู</p>
      <div className="mt-4">
        {list.length === 0 ? (
          <div className="rounded-2xl bg-sf p-4 text-sm text-mu">
            คุณยังไม่มีรถที่กำลังขาย{" "}
            <Link href="/sell" className="font-semibold text-ac2 hover:underline dark:text-ac">
              ลงขายรถ
            </Link>{" "}
            ก่อน แล้วกลับมาเสนอ
          </div>
        ) : (
          <OfferForm wantedId={ad.id} cars={list} />
        )}
      </div>
      {offered.size > 0 && <p className="mt-3 text-xs text-mu">คุณเสนอรถให้ประกาศนี้แล้ว {offered.size} คัน (สูงสุด 3 คัน)</p>}
    </div>
  );
}

/** Owner side: the cars sellers offered, newest first. */
async function OwnerOffers({ adId }: { adId: string }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("wanted_offers")
    .select(
      "id, created_at, conversation_id, seller_id, cars(id, model, sub_model, year, price, mileage, province, status, brands(name, slug), car_images(storage_path, sort_order)), profiles!wanted_offers_seller_id_fkey(display_name, avatar_path)",
    )
    .eq("wanted_id", adId)
    .order("created_at", { ascending: false });
  const offers = ((data ?? []) as unknown as OfferRow[]).filter((o) => o.cars);

  return (
    <section className="rounded-3xl border border-ln bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-tx">รถที่ผู้ขายเสนอมา ({formatNumber(offers.length)})</h2>
      {offers.length === 0 ? (
        <p className="mt-2 text-sm text-mu">ยังไม่มีข้อเสนอ เมื่อมีผู้ขายเสนอรถ คุณจะได้แจ้งเตือนทางแชท</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {offers.map((o) => {
            const car = o.cars!;
            const cover = sortedImages(car)[0];
            const gone = car.status === "sold" || car.status === "draft";
            return (
              <li key={o.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-ln p-3 sm:flex-nowrap">
                <Link href={`/cars/${car.id}`} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-sf">
                  {cover && <Image src={carImageUrl(cover.storage_path)} alt="" fill sizes="80px" className="object-cover" />}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/cars/${car.id}`} className="block truncate font-semibold text-tx hover:text-ac2 dark:hover:text-ac">
                    {carTitle(car)}
                  </Link>
                  <p className="text-sm text-tx">
                    {formatPrice(car.price)} <span className="text-mu">· {formatNumber(car.mileage)} กม. · {car.province}</span>
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-mu">
                    <Avatar path={o.profiles?.avatar_path} name={o.profiles?.display_name} size={18} />
                    {o.profiles?.display_name || "ผู้ขาย"} · {dateFmt.format(new Date(o.created_at))}
                    {gone && <span className="ml-1 rounded-full bg-sf px-2 py-0.5">ขายแล้ว</span>}
                  </p>
                </div>
                {o.conversation_id && (
                  <Link
                    href={`/messages/${o.conversation_id}`}
                    className="btn inline-flex items-center gap-1.5 rounded-full bg-inv px-4 py-2 text-sm font-semibold text-invtx"
                  >
                    <ChatIcon className="size-4" />
                    แชท
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Owner side: cars already on the site that fit. */
async function SiteMatches({ ad }: { ad: WantedAd }) {
  const { cars, total } = await listCars(wantedFilters(ad), 6);
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-lg font-semibold text-tx">รถบน 2car ที่ตรงกับประกาศ ({formatNumber(total)})</h2>
        {total > 0 && (
          <Link href={wantedSearchHref(ad)} className="text-sm font-semibold text-ac2 hover:underline dark:text-ac">
            ดูทั้งหมด →
          </Link>
        )}
      </div>
      <div className="mt-3">
        {cars.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-ln bg-card p-6 text-sm text-mu">ตอนนี้ยังไม่มีรถที่ตรงทุกเงื่อนไข รอผู้ขายเสนอมาได้เลย</p>
        ) : (
          <CarGrid cars={cars} />
        )}
      </div>
    </section>
  );
}
