import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { bodyTypeLabel, getBrands, getSitemapData } from "@/lib/cars";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = {
  title: "รถมือสองแยกตามยี่ห้อและประเภท",
  description: "เลือกดูรถมือสองตามยี่ห้อ Toyota, Honda, Isuzu, Mazda และอื่นๆ หรือตามประเภท เก๋ง SUV กระบะ รถตู้",
  alternates: { canonical: "/brands" },
};

export default function BrandsPage() {
  return (
    <>
      <PageHeader eyebrow="ยี่ห้อรถ" title="เลือกซื้อตามยี่ห้อ">
        รวมรถมือสองทุกยี่ห้อ กดเลือกยี่ห้อเพื่อดูรุ่นและประกาศทั้งหมด
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <Suspense fallback={<BrandGridSkeleton />}>
          <BrandGrid />
        </Suspense>

        <h2 className="mb-4 mt-14 text-2xl font-bold text-tx">เลือกตามประเภทรถ</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Object.entries(bodyTypeLabel)
            .filter(([v]) => v !== "other")
            .map(([v, label]) => (
              <Link
                key={v}
                href={`/cars?body=${v}`}
                className="lift overflow-hidden rounded-3xl border border-ln bg-card text-center"
              >
                <div className="overflow-hidden bg-sf">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/mock/${v}-silver-1.svg`} alt="" className="car-pic aspect-[4/3] w-full object-cover" />
                </div>
                <p className="py-3 font-semibold text-tx">{label}</p>
              </Link>
            ))}
        </div>
      </div>
    </>
  );
}

async function BrandGrid() {
  const [brands, { cars }] = await Promise.all([getBrands(), getSitemapData()]);
  const counts = new Map<string, number>();
  for (const c of cars) counts.set(c.brand, (counts.get(c.brand) ?? 0) + 1);
  const sorted = [...brands].sort((a, b) => (counts.get(b.slug) ?? 0) - (counts.get(a.slug) ?? 0));

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {sorted.map((b, i) => {
        const n = counts.get(b.slug) ?? 0;
        return (
          <Link
            key={b.id}
            href={`/brands/${b.slug}`}
            style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
            className="fade-up lift group flex items-center gap-3 rounded-3xl border border-ln bg-card p-4"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sf font-display text-lg font-bold text-ac2 transition-colors group-hover:bg-ac group-hover:text-on">
              {b.name.charAt(0)}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold text-tx">{b.name}</span>
              <span className="text-xs text-mu">{n > 0 ? `${formatNumber(n)} คัน` : "ยังไม่มีประกาศ"}</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function BrandGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {Array.from({ length: 15 }, (_, i) => (
        <div key={i} className="h-[76px] animate-pulse rounded-3xl bg-sf" />
      ))}
    </div>
  );
}
