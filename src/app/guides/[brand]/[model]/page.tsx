import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CarGrid, CarGridSkeleton } from "@/components/car-card";
import { CostCalculator } from "@/components/cost-calculator";
import { listCars } from "@/lib/cars";
import { formatMileage, formatNumber, formatPrice } from "@/lib/format";
import { MIN_PER_YEAR, getGuideMarket } from "@/lib/guide-market";
import { GENERAL_CHECKS, GUIDES, type Guide, findGuide, guideChecks, guideHref } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ brand: g.brandSlug, model: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/guides/[brand]/[model]">): Promise<Metadata> {
  const { brand, model } = await params;
  const g = findGuide(brand, model);
  if (!g) return { title: "ไม่พบคู่มือ" };
  const name = `${g.brandName} ${g.name}`;
  return {
    title: `${name} มือสอง ปีไหนดี ราคาเท่าไหร่ ต้องเช็กอะไร`,
    description: `คู่มือซื้อ ${name} มือสอง: รุ่นและปีที่ผลิต ข้อดีข้อเสีย ปีไหนน่าซื้อ ราคามือสองแยกตามปีจากประกาศจริง และเช็กลิสต์ก่อนซื้อ`,
    alternates: { canonical: guideHref(g) },
  };
}

export default async function GuidePage({ params }: PageProps<"/guides/[brand]/[model]">) {
  const { brand, model } = await params;
  const g = findGuide(brand, model);
  if (!g) notFound();
  const name = `${g.brandName} ${g.name}`;
  const checks = guideChecks(g);
  // Same kind of car first, then the same brand.
  const related = [
    ...GUIDES.filter((x) => x !== g && x.body === g.body),
    ...GUIDES.filter((x) => x !== g && x.body !== g.body && x.brandSlug === g.brandSlug),
  ].slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(g) }} />
      <nav className="mb-3 text-sm text-mu" aria-label="breadcrumb">
        <Link href="/" className="hover:text-ac2">
          หน้าแรก
        </Link>
        <span className="mx-1.5">/</span>
        <Link href="/guides" className="hover:text-ac2">
          คู่มือรถมือสอง
        </Link>
        <span className="mx-1.5">/</span>
        <span>{name}</span>
      </nav>

      <header className="max-w-3xl">
        <span className="rounded-full bg-sf px-3 py-1 text-xs font-semibold text-mu">{g.segment}</span>
        <h1 className="mt-3 text-3xl font-bold text-tx sm:text-4xl">คู่มือซื้อ {name} มือสอง</h1>
        <p className="mt-3 text-lg text-mu">{g.intro}</p>
      </header>

      <Suspense fallback={<div className="mt-8 h-72 animate-pulse rounded-3xl bg-sf" />}>
        <MarketSection guide={g} />
      </Suspense>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <section className="rounded-3xl border border-ln bg-card p-5 sm:p-6">
            <h2 className="text-xl font-bold text-tx">รุ่นและปีที่ผลิต</h2>
            <ol className="mt-4 space-y-4 border-l-2 border-ln pl-5">
              {g.generations.map((gen) => (
                <li key={gen.years} className="relative">
                  <span aria-hidden className="absolute -left-[1.6rem] top-1.5 size-3 rounded-full bg-ac ring-4 ring-card" />
                  <p className="text-sm font-semibold text-ac2 dark:text-ac">{gen.years}</p>
                  <p className="font-semibold text-tx">{gen.name}</p>
                  <p className="mt-0.5 text-sm text-mu">{gen.notes}</p>
                </li>
              ))}
            </ol>
          </section>

          <div className="grid gap-6 sm:grid-cols-2">
            <section className="rounded-3xl border border-ln bg-card p-5">
              <h2 className="font-bold text-tx">ข้อดี</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {g.pros.map((p) => (
                  <li key={p} className="flex gap-2 text-tx">
                    <span aria-hidden className="text-emerald-600 dark:text-emerald-400">
                      ✓
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-3xl border border-ln bg-card p-5">
              <h2 className="font-bold text-tx">ข้อควรรู้</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {g.cons.map((p) => (
                  <li key={p} className="flex gap-2 text-tx">
                    <span aria-hidden className="text-amber-600 dark:text-amber-400">
                      !
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rounded-3xl border border-ac/40 bg-ac/5 p-5 sm:p-6">
            <h2 className="text-xl font-bold text-tx">ปีไหนน่าซื้อ</h2>
            <p className="mt-2 text-tx">{g.pick}</p>
          </section>

          <section className="rounded-3xl border border-ln bg-card p-5 sm:p-6">
            <h2 className="text-xl font-bold text-tx">เช็กลิสต์ก่อนซื้อ {name}</h2>
            <div className="mt-4 space-y-5">
              {checks.map((c) => (
                <div key={c.title}>
                  <h3 className="text-sm font-semibold text-mu">{c.title}</h3>
                  <ul className="mt-2 space-y-2 text-sm">
                    {c.items.map((i) => (
                      <li key={i} className="flex gap-2.5 text-tx">
                        <span aria-hidden className="mt-0.5 grid size-4 shrink-0 place-items-center rounded border-[1.5px] border-ac" />
                        {i}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div>
                <h3 className="text-sm font-semibold text-mu">ทุกคันควรเช็ก</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {GENERAL_CHECKS.map((i) => (
                    <li key={i} className="flex gap-2.5 text-tx">
                      <span aria-hidden className="mt-0.5 grid size-4 shrink-0 place-items-center rounded border-[1.5px] border-ln" />
                      {i}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
          <div className="rounded-3xl border border-ln bg-card p-5">
            <p className="font-semibold text-tx">เครื่องมือช่วยตัดสินใจ</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/estimate" className="text-ac2 hover:underline dark:text-ac">
                  ประเมินราคารถมือสอง →
                </Link>
              </li>
              <li>
                <Link href="/loan" className="text-ac2 hover:underline dark:text-ac">
                  คำนวณค่างวด →
                </Link>
              </li>
              <li>
                <Link href="/compare" className="text-ac2 hover:underline dark:text-ac">
                  เปรียบเทียบรถหลายคัน →
                </Link>
              </li>
              <li>
                <Link href={`/cars?clean=1&brand=${g.brandSlug}`} className="text-ac2 hover:underline dark:text-ac">
                  {g.brandName} ที่ผู้ขายยืนยันว่าไม่ชน ไม่จมน้ำ →
                </Link>
              </li>
            </ul>
          </div>
          {related.length > 0 && (
            <div className="rounded-3xl border border-ln bg-card p-5">
              <p className="font-semibold text-tx">คู่มือรุ่นใกล้เคียง</p>
              <ul className="mt-3 space-y-2 text-sm">
                {related.map((r) => (
                  <li key={guideHref(r)}>
                    <Link href={guideHref(r)} className="text-tx hover:text-ac2">
                      {r.brandName} {r.name} <span className="text-mu">· {r.segment}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <Suspense fallback={<CarGridSkeleton />}>
        <OnSale guide={g} />
      </Suspense>

      <p className="mt-10 text-xs text-mu">
        เนื้อหาเป็นข้อมูลทั่วไปเพื่อประกอบการตัดสินใจ สเปกและอุปกรณ์ต่างกันตามปีและรุ่นย่อย ตรวจสอบกับรถคันจริงและศูนย์บริการก่อนซื้อ
        ราคาคำนวณจากประกาศบน 2car ไม่ใช่ราคากลางทางการ
      </p>
    </div>
  );
}

/** Fewer listings than this: show the plain min–max instead of the trimmed range. */
const FEW = 5;

/** Prices change slowly: computed at most once an hour per model. */
async function cachedMarket(brandSlug: string, slug: string) {
  "use cache";
  cacheLife("hours");
  const g = findGuide(brandSlug, slug)!;
  return getGuideMarket(g, Date.now());
}

async function MarketSection({ guide: g }: { guide: Guide }) {
  const m = await cachedMarket(g.brandSlug, g.slug);
  const name = `${g.brandName} ${g.name}`;
  const listHref = `/cars?brand=${g.brandSlug}&q=${encodeURIComponent(g.match[0].replace(/%$/, ""))}`;

  if (m.sample === 0 || m.mid == null) {
    return (
      <section className="mt-8 rounded-3xl border border-dashed border-ln bg-card p-6">
        <h2 className="text-xl font-bold text-tx">ราคา {name} มือสองบน 2car</h2>
        <p className="mt-2 text-mu">ยังมีประกาศรุ่นนี้ไม่พอสำหรับคำนวณราคา บันทึกการค้นหาไว้ แล้วเราจะแจ้งเมื่อมีคันใหม่ลงขาย</p>
        <Link href={listHref} className="btn mt-4 inline-flex rounded-full bg-ac px-5 py-2.5 text-sm font-semibold text-on">
          ค้นหา {name} →
        </Link>
      </section>
    );
  }

  const years = m.years;
  const maxHigh = Math.max(...years.map((y) => y.high));
  const minLow = Math.min(...years.map((y) => y.low));
  const span = Math.max(maxHigh - minLow, 1);
  const pct = (v: number) => ((v - minLow) / span) * 100;
  const typical = years.reduce((a, b) => (b.count > a.count ? b : a), years[0]);

  return (
    <>
      <section className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={`ราคา ${name} มือสอง`}>
        <Fact
          label="ราคากลาง"
          value={formatPrice(m.mid)}
          sub={`จาก ${formatNumber(m.sample)} ประกาศใน 1 ปี${m.sample < FEW ? " (ข้อมูลยังน้อย)" : ""}`}
          accent
        />
        {m.sample >= FEW ? (
          <Fact label="ช่วงราคาส่วนใหญ่" value={range(m.low!, m.high!)} sub="ตัดราคาสูงและต่ำสุด 10% ออก" />
        ) : (
          <Fact
            label="ต่ำสุด–สูงสุด"
            value={range(minLow, maxHigh)}
            sub="ทุกประกาศใน 1 ปี"
          />
        )}
        <Fact label="เลขไมล์กลาง" value={formatMileage(m.mileage!)} sub="ของรถที่ลงขาย" />
        <Link href={listHref} className="lift block rounded-2xl border border-ac bg-ac/10 p-4">
          <p className="text-xs text-mu">กำลังขายตอนนี้</p>
          <p className="mt-1 font-display text-2xl font-bold text-ac2 dark:text-ac">{formatNumber(m.live)} คัน</p>
          <p className="mt-1 text-xs font-semibold text-tx">ดูรถทั้งหมด →</p>
        </Link>
      </section>

      <section className="mt-6 rounded-3xl border border-ln bg-card p-5 sm:p-6">
        <h2 className="text-xl font-bold text-tx">ราคา {name} มือสองแยกตามปี</h2>
        <p className="mt-1 text-sm text-mu">เส้นคือช่วงราคาต่ำสุดถึงสูงสุด จุดคือราคากลางของปีนั้น</p>
        <ul className="mt-5 space-y-3">
          {years.map((y) => {
            const ranged = y.count >= MIN_PER_YEAR;
            return (
              <li key={y.year} className="grid grid-cols-[3.5rem_1fr] items-center gap-3 sm:grid-cols-[3.5rem_1fr_11rem]">
                <span className="font-semibold tabular-nums text-tx">{y.year}</span>
                <span className="relative h-6" aria-hidden>
                  <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-ln" />
                  {ranged && (
                    <span
                      className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-ac2/30 dark:bg-ac/30"
                      style={{ left: `${pct(y.low)}%`, width: `${Math.max(pct(y.high) - pct(y.low), 1)}%` }}
                    />
                  )}
                  <span
                    className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-ac2 dark:bg-ac"
                    style={{ left: `${pct(y.mid)}%` }}
                  />
                </span>
                <span className="col-start-2 text-sm tabular-nums sm:col-start-auto sm:text-right">
                  <b className="text-tx">{formatPrice(y.mid)}</b>{" "}
                  <span className="text-mu">
                    · {formatNumber(y.count)} คัน{ranged ? ` · ${range(y.low, y.high)}` : ""}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer font-semibold text-tx">ดูเป็นตาราง</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[30rem] text-left tabular-nums">
              <thead className="text-xs text-mu">
                <tr>
                  <th className="py-2 pr-3 font-medium">ปี</th>
                  <th className="py-2 pr-3 text-right font-medium">ราคากลาง</th>
                  <th className="py-2 pr-3 text-right font-medium">ต่ำสุด</th>
                  <th className="py-2 pr-3 text-right font-medium">สูงสุด</th>
                  <th className="py-2 pr-3 text-right font-medium">ไมล์กลาง</th>
                  <th className="py-2 text-right font-medium">จำนวน</th>
                </tr>
              </thead>
              <tbody>
                {years.map((y) => (
                  <tr key={y.year} className="border-t border-ln">
                    <td className="py-1.5 pr-3 text-tx">{y.year}</td>
                    <td className="py-1.5 pr-3 text-right text-tx">{formatPrice(y.mid)}</td>
                    <td className="py-1.5 pr-3 text-right text-mu">{formatPrice(y.low)}</td>
                    <td className="py-1.5 pr-3 text-right text-mu">{formatPrice(y.high)}</td>
                    <td className="py-1.5 pr-3 text-right text-mu">{formatMileage(y.mileage)}</td>
                    <td className="py-1.5 text-right text-mu">{formatNumber(y.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="mt-6">
        <h2 className="mb-1 text-xl font-bold text-tx">ค่าใช้รถจริงต่อเดือน</h2>
        <p className="mb-4 text-sm text-mu">
          ตัวอย่าง {name} ปี {typical.year} ราคา {formatPrice(typical.mid)} ปรับระยะทางและเงื่อนไขผ่อนได้
        </p>
        <CostCalculator
          car={{ price: typical.mid, year: typical.year, mileage: typical.mileage, fuel: g.fuel, body_type: g.body }}
        />
      </section>
    </>
  );
}

async function OnSale({ guide: g }: { guide: Guide }) {
  const { cars, total } = await listCars({ brand: g.brandSlug, modelPatterns: g.match, sort: "latest" }, 8);
  if (cars.length === 0) return null;
  const name = `${g.brandName} ${g.name}`;
  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold text-tx">{name} มือสองที่กำลังขาย</h2>
        {total > cars.length && (
          <Link
            href={`/cars?brand=${g.brandSlug}&q=${encodeURIComponent(g.match[0].replace(/%$/, ""))}`}
            className="text-sm font-semibold text-ac2 hover:underline dark:text-ac"
          >
            ดูทั้งหมด {formatNumber(total)} คัน →
          </Link>
        )}
      </div>
      <CarGrid cars={cars} />
    </section>
  );
}

function Fact({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className="rounded-2xl border border-ln bg-card p-4">
      <p className="text-xs text-mu">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${accent ? "text-ac2 dark:text-ac" : "text-tx"}`}>{value}</p>
      <p className="mt-1 text-xs text-mu">{sub}</p>
    </div>
  );
}

const range = (lo: number, hi: number) => (lo === hi ? short(lo) : `${short(lo)}–${short(hi)}`);

/** ฿385k / ฿1.2M style, for ranges. */
function short(n: number) {
  return n >= 1_000_000 ? `฿${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 2)}M` : `฿${Math.round(n / 1000)}k`;
}

function jsonLd(g: Guide) {
  const name = `${g.brandName} ${g.name}`;
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: `คู่มือซื้อ ${name} มือสอง`,
      description: g.intro,
      url: `${SITE_URL}${guideHref(g)}`,
      publisher: { "@type": "Organization", name: "2car" },
      about: { "@type": "Car", brand: g.brandName, model: g.name },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        { q: `${name} มือสองปีไหนน่าซื้อ`, a: g.pick },
        { q: `${name} มีข้อดีอะไร`, a: g.pros.join(" ") },
        { q: `ซื้อ ${name} มือสองต้องเช็กอะไรบ้าง`, a: [...guideChecks(g).flatMap((c) => c.items), ...GENERAL_CHECKS].join(" ") },
      ].map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
