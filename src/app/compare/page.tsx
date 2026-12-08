import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import {
  type Car,
  bodyTypeLabel,
  fuelLabel,
  getCarsByIds,
  sortedImages,
  statusLabel,
  transmissionLabel,
} from "@/lib/cars";
import { formatMileage, formatNumber, formatPrice } from "@/lib/format";
import { monthlyPayment } from "@/lib/loan";
import { DEFAULT_INPUTS, ENERGY_PRICE, ownershipCost } from "@/lib/ownership-cost";
import { carImageUrl } from "@/lib/supabase/env";
import { RemoveFromCompare } from "./remove-button";

export const metadata: Metadata = {
  title: "เปรียบเทียบรถ",
  robots: { index: false },
};

const requestTime = () => Date.now();

type Row = {
  label: string;
  value: (c: Car) => string;
  // Number used to pick the best car in this row; "low" or "high" wins.
  score?: (c: Car) => number;
  best?: "low" | "high";
};

/** Rows that need the current year: true monthly cost with the default assumptions. */
function costRows(year: number): Row[] {
  const cost = (c: Car) => ownershipCost(c, { ...DEFAULT_INPUTS, energyPrice: ENERGY_PRICE[c.fuel] }, year);
  return [
    {
      label: "ค่าใช้รถจริง / เดือน",
      value: (c) => `฿${formatNumber(Math.round(cost(c).perMonth / 100) * 100)}`,
      score: (c) => cost(c).perMonth,
      best: "low",
    },
    {
      label: "ต่อกิโลเมตร",
      value: (c) => `฿${cost(c).perKm.toFixed(2)}`,
      score: (c) => cost(c).perKm,
      best: "low",
    },
  ];
}

const baseRows: Row[] = [
  { label: "ราคา", value: (c) => formatPrice(c.price), score: (c) => c.price, best: "low" },
  {
    label: "ผ่อนประมาณ / เดือน",
    value: (c) => `฿${formatNumber(Math.ceil(monthlyPayment(c.price) / 100) * 100)}`,
    score: (c) => c.price,
    best: "low",
  },
  { label: "ปี", value: (c) => String(c.year), score: (c) => c.year, best: "high" },
  { label: "เลขไมล์", value: (c) => formatMileage(c.mileage), score: (c) => c.mileage, best: "low" },
  { label: "เกียร์", value: (c) => transmissionLabel[c.transmission] },
  { label: "เชื้อเพลิง", value: (c) => fuelLabel[c.fuel] },
  { label: "ประเภท", value: (c) => bodyTypeLabel[c.body_type] },
  { label: "สี", value: (c) => c.color ?? "-" },
  { label: "จังหวัด", value: (c) => c.province },
  { label: "สถานะ", value: (c) => statusLabel[c.status] },
];

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <>
      <PageHeader eyebrow="เครื่องมือ" title="เปรียบเทียบรถ">
        เทียบได้สูงสุด 3 คัน ช่องสีส้มคือคันที่ดีที่สุดในแถวนั้น ค่างวดคิดจากดาวน์ 20% ดอกเบี้ย 3.5% 72 งวด
        ค่าใช้รถจริงคิดจากขับเดือนละ 1,500 กม. ใช้ 5 ปี รวมน้ำมัน ประกัน ภาษี ซ่อมบำรุง และค่าเสื่อม (ดูรายละเอียดที่{" "}
        <Link href="/cost" className="underline">
          หน้าค่าใช้รถ
        </Link>
        )
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-3xl bg-sf" />}>
          <CompareTable searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function CompareTable({ searchParams }: { searchParams: PageProps<"/compare">["searchParams"] }) {
  const sp = await searchParams;
  const raw = typeof sp.ids === "string" ? sp.ids : "";
  const cars = await getCarsByIds(raw.split(",").filter(Boolean));
  const ids = cars.map((c) => c.id);

  if (cars.length < 2) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
        <p className="text-lg font-semibold text-tx">เลือกรถอย่างน้อย 2 คันเพื่อเปรียบเทียบ</p>
        <p className="max-w-md text-sm text-mu">กดปุ่ม “+ เทียบ” บนรูปรถในหน้าค้นหา แล้วกด “เปรียบเทียบ” ที่แถบด้านล่าง</p>
        <Link href="/cars" className="btn mt-2 rounded-full bg-ac px-6 py-3 font-semibold text-on">
          ไปเลือกรถ →
        </Link>
      </div>
    );
  }

  const year = new Date(requestTime()).getFullYear();
  const [first, ...rest] = baseRows;
  const rows = [first, baseRows[1], ...costRows(year), ...rest.slice(1)];

  const bestIndex = (row: Row) => {
    if (!row.score || !row.best) return new Set<number>();
    const scores = cars.map(row.score);
    const target = row.best === "low" ? Math.min(...scores) : Math.max(...scores);
    // No highlight when every car ties.
    if (scores.every((s) => s === target)) return new Set<number>();
    return new Set(scores.flatMap((s, i) => (s === target ? [i] : [])));
  };

  return (
    <div className="overflow-x-auto rounded-3xl border border-ln bg-card">
      <table className="w-full min-w-[640px] table-fixed border-collapse text-sm">
        <colgroup>
          <col className="w-36 sm:w-44" />
          {cars.map((c) => (
            <col key={c.id} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className="p-4" />
            {cars.map((c) => {
              const cover = sortedImages(c)[0];
              const name = [c.brands.name, c.model].join(" ");
              return (
                <th key={c.id} className="p-4 text-left align-top font-normal">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sf">
                    {cover && (
                      <Image
                        src={carImageUrl(cover.storage_path)}
                        alt={name}
                        fill
                        sizes="(min-width: 1024px) 320px, 45vw"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <p className="mt-3 line-clamp-1 font-display text-base font-semibold text-tx">{name}</p>
                  <p className="line-clamp-1 text-mu">{c.sub_model ?? " "}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Link href={`/cars/${c.id}`} className="text-sm font-semibold text-ac2 hover:underline">
                      ดูรถ →
                    </Link>
                    <RemoveFromCompare id={c.id} ids={ids} />
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const best = bestIndex(row);
            return (
              <tr key={row.label} className="border-t border-ln">
                <th scope="row" className="bg-sf/60 px-4 py-3 text-left font-medium text-mu">
                  {row.label}
                </th>
                {cars.map((c, i) => (
                  <td key={c.id} className="px-4 py-3">
                    <span
                      className={
                        best.has(i)
                          ? "inline-flex items-center gap-1 rounded-full bg-ac px-2.5 py-0.5 font-semibold text-on"
                          : "text-tx"
                      }
                    >
                      {row.value(c)}
                      {best.has(i) && <span aria-label="ดีที่สุด">★</span>}
                    </span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
