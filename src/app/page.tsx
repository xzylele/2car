import Link from "next/link";
import { Suspense } from "react";
import { CarGrid, CarGridSkeleton } from "@/components/car-card";
import { CalculatorIcon, SearchIcon } from "@/components/icons";
import { RecentlyViewed } from "@/components/recently-viewed";
import { SearchFilters } from "@/components/search-filters";
import { getBrands, listCars } from "@/lib/cars";

const budgets = [
  { label: "ไม่เกิน 3 แสน", max: 300000 },
  { label: "ไม่เกิน 5 แสน", max: 500000 },
  { label: "ไม่เกิน 7 แสน", max: 700000 },
  { label: "ไม่เกิน 1 ล้าน", max: 1000000 },
];

// Home is just the entry point: search, latest cars, and doors to the other pages.
export default function Home() {
  return (
    <>
      <Hero />

      <Suspense fallback={<div className="h-[62px] border-y border-ln bg-sf" />}>
        <BrandStrip />
      </Suspense>

      <Suspense fallback={null}>
        <FeaturedCars />
      </Suspense>
      <Suspense fallback={null}>
        <AuctionCars />
      </Suspense>

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-ac2">อัปเดตทุกวัน</p>
            <h2 className="text-2xl font-bold text-tx sm:text-3xl">รถลงใหม่ล่าสุด</h2>
          </div>
          <Link href="/cars" className="btn shrink-0 rounded-full border-[1.5px] border-ln px-4 py-2 text-sm font-semibold text-tx hover:border-ac">
            ดูทั้งหมด →
          </Link>
        </div>
        <Suspense fallback={<CarGridSkeleton />}>
          <LatestCars />
        </Suspense>
      </section>

      <RecentlyViewed />

      <section className="mx-auto mt-16 grid max-w-6xl gap-4 px-4 md:grid-cols-3">
        <Link href="/brands" className="lift group rounded-3xl border border-ln bg-card p-6">
          <span className="inline-flex rounded-2xl bg-sf p-3 text-ac2 transition-colors group-hover:bg-ac group-hover:text-on">
            <SearchIcon />
          </span>
          <h3 className="mt-4 text-xl font-bold text-tx">เลือกตามยี่ห้อ</h3>
          <p className="mt-1 text-sm text-mu">ดูรถแยกตามยี่ห้อ รุ่น และประเภท เก๋ง SUV กระบะ</p>
          <p className="mt-4 text-sm font-semibold text-ac2">ไปหน้ายี่ห้อรถ →</p>
        </Link>
        <Link href="/loan" className="lift group rounded-3xl border border-ln bg-card p-6">
          <span className="inline-flex rounded-2xl bg-sf p-3 text-ac2 transition-colors group-hover:bg-ac group-hover:text-on">
            <CalculatorIcon />
          </span>
          <h3 className="mt-4 text-xl font-bold text-tx">คำนวณค่างวด</h3>
          <p className="mt-1 text-sm text-mu">รู้เงินดาวน์และค่างวดต่อเดือนก่อนไปดูรถจริง</p>
          <p className="mt-4 text-sm font-semibold text-ac2">ไปหน้าคำนวณ →</p>
        </Link>
        <Link href="/sell" className="btn group relative overflow-hidden rounded-3xl bg-inv p-6 text-invtx">
          <span aria-hidden className="absolute -bottom-16 -right-16 size-48 rounded-full bg-ac opacity-30 blur-2xl dark:bg-bg" />
          <span className="relative inline-flex rounded-2xl bg-ac px-3 py-1.5 text-sm font-bold text-on dark:bg-bg dark:text-ac">
            ฟรี
          </span>
          <h3 className="relative mt-4 text-xl font-bold">มีรถอยากขาย?</h3>
          <p className="relative mt-1 text-sm opacity-80">ลงประกาศฟรี ใส่รูปได้หลายรูป ผู้ซื้อทักหาคุณโดยตรง</p>
          <p className="relative mt-4 text-sm font-semibold">ลงขายรถเลย →</p>
        </Link>
      </section>
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="absolute -left-40 top-20 size-96 rounded-full bg-ac opacity-10 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:pt-14 lg:grid-cols-[1.1fr_1fr]">
        <div className="fade-up">
          <p className="inline-flex items-center gap-2 rounded-full bg-sf px-3 py-1 text-xs font-semibold text-ac2 ring-1 ring-ln">
            <span className="size-1.5 animate-pulse rounded-full bg-ac" />
            ตลาดรถมือสองออนไลน์
          </p>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.15] text-tx sm:text-5xl lg:text-6xl">
            รถมือสองดีๆ
            <br />
            <span className="relative inline-block text-ac2 dark:text-ac">
              ไม่ต้องตามหานาน
              <svg aria-hidden viewBox="0 0 300 12" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full text-ac/40">
                <path d="M2 9 Q 150 0 298 7" stroke="currentColor" strokeWidth="5" fill="none" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-mu">
            เลือกตามยี่ห้อ งบประมาณ และจังหวัดใกล้บ้าน คุยกับผู้ขายได้ทันทีผ่าน LINE
          </p>

          <div className="mt-7 rounded-3xl border border-ln bg-card p-3 shadow-[0_24px_60px_-30px_rgb(255_106_19/0.45)] sm:p-4">
            <Suspense fallback={<div className="h-10 animate-pulse rounded-xl bg-sf" />}>
              <HomeSearch />
            </Suspense>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-mu">งบประมาณ:</span>
            {budgets.map((b) => (
              <Link key={b.max} href={`/cars?maxPrice=${b.max}`} className="chip rounded-full px-3.5 py-1.5 font-medium">
                {b.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Static picture with gently floating badges (no driving animation) */}
        <div className="relative hidden lg:block" aria-hidden>
          <div className="relative aspect-square overflow-hidden rounded-[2.5rem] bg-ac">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_20%,rgb(255_255_255/0.35),transparent_55%)]" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mock/suv-white-1.svg"
              alt=""
              className="absolute inset-x-6 bottom-10 w-[calc(100%-3rem)] rounded-3xl shadow-2xl"
            />
          </div>
          <div className="float-a absolute -left-6 top-12 rounded-2xl border border-ln bg-card px-4 py-3 shadow-xl">
            <p className="text-xs text-mu">ผ่อนเริ่มต้น</p>
            <p className="font-display text-lg font-bold text-tx">~฿4,900<span className="text-sm font-medium text-mu">/เดือน</span></p>
          </div>
          <div className="float-b absolute -right-4 bottom-1/3 flex items-center gap-2 rounded-2xl border border-ln bg-card px-4 py-3 shadow-xl">
            <span className="flex size-8 items-center justify-center rounded-full bg-[#06C755] text-xs font-bold text-white">L</span>
            <p className="text-sm font-semibold text-tx">คุยผู้ขายตรง</p>
          </div>
        </div>
      </div>
    </section>
  );
}

async function BrandStrip() {
  const brands = await getBrands();
  if (brands.length === 0) return null;
  // Rendered twice so the marquee loops seamlessly.
  const items = [...brands, ...brands];
  return (
    <div className="group relative overflow-hidden border-y border-ln bg-sf py-3">
      <div className="marquee flex w-max gap-2">
        {items.map((b, i) => (
          <Link
            key={`${b.id}-${i}`}
            href={`/brands/${b.slug}`}
            tabIndex={i >= brands.length ? -1 : undefined}
            aria-hidden={i >= brands.length || undefined}
            className="chip shrink-0 rounded-full px-5 py-2 font-display text-sm font-semibold"
          >
            {b.name}
          </Link>
        ))}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-sf" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-sf" />
    </div>
  );
}

async function HomeSearch() {
  const brands = await getBrands();
  return <SearchFilters brands={brands} compact />;
}

async function LatestCars() {
  const { cars } = await listCars({ sort: "latest", plainLatest: true }, 8);
  return <CarGrid cars={cars} emptyHome />;
}

/** "กำลังประมูล": running quick-sale auctions, closing soonest first; nothing when there are none. */
async function AuctionCars() {
  const { cars, total } = await listCars({ auction: true }, 4);
  if (cars.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-14">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-violet-600 dark:text-violet-400">ใกล้ปิดก่อน</p>
          <h2 className="text-2xl font-bold text-tx sm:text-3xl">กำลังประมูล</h2>
        </div>
        {total > cars.length && (
          <Link href="/cars?auction=1" className="btn shrink-0 rounded-full border-[1.5px] border-ln px-4 py-2 text-sm font-semibold text-tx hover:border-ac">
            ดูทั้งหมด →
          </Link>
        )}
      </div>
      <CarGrid cars={cars} />
    </section>
  );
}

/** "รถแนะนำ": listings an admin featured (0022_featured.sql); nothing at all when there are none. */
async function FeaturedCars() {
  const { cars, total } = await listCars({ featuredOnly: true, sort: "latest" }, 4);
  if (cars.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-14">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-ac2">คัดมาให้</p>
          <h2 className="text-2xl font-bold text-tx sm:text-3xl">รถแนะนำ</h2>
        </div>
        {total > cars.length && (
          <Link href="/cars" className="btn shrink-0 rounded-full border-[1.5px] border-ln px-4 py-2 text-sm font-semibold text-tx hover:border-ac">
            ดูทั้งหมด →
          </Link>
        )}
      </div>
      <CarGrid cars={cars} />
    </section>
  );
}
