import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MarketBar, comparablesNote } from "@/components/market-price";
import { PageHeader } from "@/components/page-header";
import { getBrandModels, getBrands } from "@/lib/cars";
import { formatPrice } from "@/lib/format";
import { comparablesHref, getMarketEstimate } from "@/lib/market-price";

export const metadata: Metadata = {
  title: "ประเมินราคารถมือสอง",
  description: "เช็กราคากลางรถมือสองจากประกาศจริงบน 2car เลือกยี่ห้อ รุ่น ปี และเลขไมล์ รู้ช่วงราคาที่ควรซื้อหรือตั้งขาย",
  alternates: { canonical: "/estimate" },
};

const YEARS = Array.from({ length: 40 }, (_, i) => 2026 - i);

const field =
  "w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 text-tx focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15";

type Query = { brand?: string; model?: string; year?: number; mileage?: number };

function readQuery(sp: Record<string, string | string[] | undefined>): Query {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const num = (k: string) => {
    const n = Number(one(k)?.replace(/,/g, ""));
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined;
  };
  return { brand: one("brand"), model: one("model")?.slice(0, 60), year: num("year"), mileage: num("mileage") };
}

export default function EstimatePage({ searchParams }: PageProps<"/estimate">) {
  return (
    <>
      <PageHeader eyebrow="เครื่องมือ" title="ประเมินราคารถมือสอง">
        ดูราคากลางจากประกาศจริงบน 2car ทั้งรถที่ขายอยู่และขายไปแล้ว ก่อนตัดสินใจซื้อหรือตั้งราคาขาย
      </PageHeader>
      <div className="mx-auto max-w-4xl px-4 py-10">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-sf" />}>
          <Estimator searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function Estimator({ searchParams }: { searchParams: PageProps<"/estimate">["searchParams"] }) {
  const q = readQuery(await searchParams);
  const [brands, models] = await Promise.all([getBrands(), q.brand ? getBrandModels(q.brand) : Promise.resolve([])]);
  const brand = brands.find((b) => b.slug === q.brand);
  const ready = Boolean(brand && q.model && q.year);

  return (
    <>
      <form action="/estimate" className="grid gap-4 rounded-3xl border border-ln bg-card p-5 sm:grid-cols-2 sm:p-6">
        <label className="text-sm text-mu">
          ยี่ห้อ
          <select name="brand" required defaultValue={q.brand ?? ""} className={`${field} mt-1.5`}>
            <option value="" disabled>
              เลือกยี่ห้อ
            </option>
            {brands.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-mu">
          รุ่น
          <input
            name="model"
            required
            list="estimate-models"
            defaultValue={q.model}
            placeholder="เช่น Yaris Ativ, Civic, D-Max"
            className={`${field} mt-1.5`}
          />
          <datalist id="estimate-models">
            {models.map((m) => (
              <option key={m.slug} value={m.name} />
            ))}
          </datalist>
        </label>
        <label className="text-sm text-mu">
          ปีรถ
          <select name="year" required defaultValue={q.year ?? ""} className={`${field} mt-1.5`}>
            <option value="" disabled>
              เลือกปี
            </option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-mu">
          เลขไมล์ (กม.) <span className="text-xs">ถ้ามี</span>
          <input
            name="mileage"
            type="number"
            min={0}
            step={1000}
            inputMode="numeric"
            defaultValue={q.mileage}
            placeholder="เช่น 60000"
            className={`${field} mt-1.5`}
          />
        </label>
        <button type="submit" className="btn rounded-full bg-ac px-6 py-3 font-semibold text-on sm:col-span-2 sm:justify-self-start">
          ประเมินราคา
        </button>
      </form>

      {ready && brand && <Result brand={brand} model={q.model!} year={q.year!} mileage={q.mileage} />}

      <p className="mt-6 text-xs text-mu">
        ราคาประเมินคิดจากประกาศบน 2car ในรอบ 1 ปี ปรับตามปีรถ (ประมาณ 7% ต่อปี) และเลขไมล์ (ประมาณ 1% ต่อ 10,000 กม.)
        สภาพรถจริง ประวัติการซ่อม และอุปกรณ์เสริมทำให้ราคาต่างไปได้ ใช้เป็นแนวทางเท่านั้น
      </p>
    </>
  );
}

async function Result({
  brand,
  model,
  year,
  mileage,
}: {
  brand: { slug: string; name: string };
  model: string;
  year: number;
  mileage?: number;
}) {
  const query = { brandSlug: brand.slug, model, year, mileage };
  const e = await getMarketEstimate(query);
  const name = `${brand.name} ${model} ${year}`;

  if (!e) {
    return (
      <section className="mt-6 rounded-3xl border border-dashed border-ln bg-card p-6 text-center">
        <p className="font-semibold text-tx">ข้อมูล {name} ยังไม่พอประเมินราคา</p>
        <p className="mt-1 text-sm text-mu">
          ต้องมีประกาศรุ่นนี้ในปีใกล้เคียงอย่างน้อย 3 คัน ลองเช็กชื่อรุ่นให้ตรงกับประกาศ หรือดูรถที่ขายอยู่ตอนนี้
        </p>
        <Link
          href={`/cars?${new URLSearchParams({ brand: brand.slug, q: model })}`}
          className="mt-4 inline-block text-sm font-semibold text-ac2 hover:underline dark:text-ac"
        >
          ดู {brand.name} {model} ที่ขายอยู่ →
        </Link>
      </section>
    );
  }

  return (
    <section className="mt-6 rounded-3xl border border-ln bg-card p-6" aria-live="polite">
      <p className="text-sm text-mu">ราคากลาง {name}</p>
      <p className="mt-1 font-display text-4xl font-bold text-ac2 dark:text-ac">{formatPrice(e.mid)}</p>
      <p className="mt-1 text-tx">
        ช่วงราคาปกติ{" "}
        <span className="font-semibold">
          {formatPrice(e.low)} – {formatPrice(e.high)}
        </span>
      </p>
      <MarketBar estimate={e} />
      <p className="mt-2 text-xs text-mu">{comparablesNote(e)}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={comparablesHref(query, e)} className="btn rounded-full bg-inv px-5 py-2.5 text-sm font-semibold text-invtx">
          ดูคันที่ใกล้เคียง →
        </Link>
        <Link href="/sell" className="btn rounded-full border-[1.5px] border-ln px-5 py-2.5 text-sm font-semibold text-tx hover:border-ac">
          ลงขายรถของคุณ
        </Link>
      </div>
    </section>
  );
}
