import Link from "next/link";
import { Suspense } from "react";
import { CarGrid, CarGridSkeleton } from "@/components/car-card";
import { CalculatorIcon, SearchIcon, ShieldIcon } from "@/components/icons";
import { SearchFilters } from "@/components/search-filters";
import { bodyTypeLabel, getBrands, listCars } from "@/lib/cars";

const budgets = [
  { label: "ไม่เกิน 3 แสน", max: 300000 },
  { label: "ไม่เกิน 5 แสน", max: 500000 },
  { label: "ไม่เกิน 7 แสน", max: 700000 },
  { label: "ไม่เกิน 1 ล้าน", max: 1000000 },
];

const popularBrands = ["toyota", "honda", "isuzu", "mazda", "ford", "byd"];

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-blue-700 text-white">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(circle_at_80%_-10%,#60a5fa_0,transparent_45%),radial-gradient(circle_at_0%_120%,#1e3a8a_0,transparent_50%)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-12 sm:pt-16">
          <p className="text-sm font-medium text-blue-200">ตลาดรถมือสองออนไลน์</p>
          <h1 className="mt-2 max-w-xl text-3xl font-bold leading-tight sm:text-5xl">
            หารถมือสองที่ใช่ ในงบที่ไหว
          </h1>
          <p className="mt-3 max-w-lg text-blue-100">
            เลือกตามยี่ห้อ รุ่น งบประมาณ และจังหวัดใกล้บ้าน คุยกับผู้ขายได้ทันทีผ่าน LINE
          </p>

          <div className="mt-8 rounded-2xl bg-white p-3 shadow-xl sm:p-4">
            <Suspense fallback={<div className="h-10 animate-pulse rounded-lg bg-zinc-100" />}>
              <HomeSearch />
            </Suspense>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-blue-200">งบประมาณ:</span>
            {budgets.map((b) => (
              <Link
                key={b.max}
                href={`/cars?maxPrice=${b.max}`}
                className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/20 hover:bg-white/20"
              >
                {b.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Body types */}
      <section className="mx-auto max-w-6xl px-4 pt-10">
        <h2 className="mb-3 text-lg font-semibold">เลือกตามประเภทรถ</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {Object.entries(bodyTypeLabel)
            .filter(([v]) => v !== "other")
            .map(([v, label]) => (
              <Link
                key={v}
                href={`/cars?body=${v}`}
                className="group rounded-xl border border-zinc-200 bg-white p-2 text-center text-sm font-medium text-zinc-700 transition hover:border-blue-500 hover:text-blue-700"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/mock/${v}-silver-1.svg`} alt="" className="mx-auto mb-1 aspect-[4/3] w-full rounded-lg object-cover" />
                {label}
              </Link>
            ))}
        </div>
      </section>

      {/* Latest */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-lg font-semibold">รถลงใหม่ล่าสุด</h2>
          <Link href="/cars" className="text-sm font-medium text-blue-600 hover:underline">
            ดูทั้งหมด →
          </Link>
        </div>
        <Suspense fallback={<CarGridSkeleton />}>
          <LatestCars />
        </Suspense>
      </section>

      {/* Popular brands */}
      <section className="mx-auto max-w-6xl px-4">
        <h2 className="mb-3 text-lg font-semibold">ยี่ห้อยอดนิยม</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {popularBrands.map((slug) => (
            <Link
              key={slug}
              href={`/brands/${slug}`}
              className="rounded-xl border border-zinc-200 bg-white py-4 text-center font-semibold capitalize text-zinc-800 transition hover:border-blue-500 hover:text-blue-700"
            >
              {slug === "byd" ? "BYD" : slug}
            </Link>
          ))}
        </div>
      </section>

      {/* Why */}
      <section className="mx-auto mt-12 max-w-6xl px-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: <SearchIcon />, title: "ค้นหาง่าย", text: "กรองตามงบ ปี ไมล์ เกียร์ และจังหวัด ได้ในคลิกเดียว" },
            { icon: <CalculatorIcon />, title: "รู้ค่างวดทันที", text: "คำนวณเงินดาวน์และค่างวดประมาณการได้ในทุกประกาศ" },
            { icon: <ShieldIcon />, title: "คุยกับผู้ขายตรง", text: "ทัก LINE หรือโทรหาผู้ขายได้เลย ไม่มีคนกลาง" },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="mb-3 inline-flex rounded-xl bg-blue-50 p-2.5 text-blue-700">{f.icon}</div>
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-zinc-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Seller CTA */}
      <section className="mx-auto mt-12 max-w-6xl px-4">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-zinc-900 p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-xl font-bold">มีรถอยากขาย?</h2>
            <p className="mt-1 text-zinc-300">ลงประกาศฟรี ใส่รูปได้หลายรูป ผู้ซื้อทักหาคุณโดยตรง</p>
          </div>
          <Link
            href="/sell"
            className="shrink-0 rounded-xl bg-white px-5 py-3 font-semibold text-zinc-900 hover:bg-zinc-100"
          >
            ลงขายรถฟรี
          </Link>
        </div>
      </section>
    </>
  );
}

async function HomeSearch() {
  const brands = await getBrands();
  return <SearchFilters brands={brands} compact />;
}

async function LatestCars() {
  const { cars } = await listCars({ sort: "latest" }, 8);
  return <CarGrid cars={cars} emptyHome />;
}
