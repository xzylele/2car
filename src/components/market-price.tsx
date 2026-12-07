import Link from "next/link";
import { formatNumber, formatPrice } from "@/lib/format";
import {
  type MarketEstimate,
  type Verdict,
  comparablesHref,
  getMarketComparison,
  mileageFactor,
  verdict as verdictOf,
  verdictLabel,
} from "@/lib/market-price";
import { type BandPoint, MarketScatter } from "./market-scatter";

const verdictStyle: Record<Verdict, string> = {
  good: "bg-emerald-600 text-white",
  fair: "bg-sf text-tx",
  high: "bg-amber-500 text-[#1a1410]",
};

/** Price range bar: the normal market range as a band, the median as a tick, a price as a dot. */
export function MarketBar({ estimate: e, price }: { estimate: MarketEstimate; price?: number }) {
  const lo = Math.min(e.low, price ?? e.low) * 0.92;
  const hi = Math.max(e.high, price ?? e.high) * 1.08;
  const pos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const center = ((e.low + e.high) / 2 - lo) / (hi - lo);
  const label = "absolute top-6 whitespace-nowrap text-[11px] tabular-nums text-mu";
  return (
    <div className="relative mt-4 h-10" aria-hidden>
      <div className="absolute inset-x-0 top-3 h-2 rounded-full bg-sf" />
      <div
        className="absolute top-3 h-2 rounded-full bg-ac/40"
        style={{ left: pos(e.low), width: `calc(${pos(e.high)} - ${pos(e.low)})` }}
      />
      <div className="absolute top-2 h-4 w-0.5 -translate-x-1/2 rounded bg-ac" style={{ left: pos(e.mid) }} />
      {price != null && (
        <div
          className="absolute top-1.5 size-5 -translate-x-1/2 rounded-full border-[3px] border-card bg-inv shadow"
          style={{ left: pos(price) }}
        />
      )}
      {(e.high - e.low) / (hi - lo) < 0.3 ? (
        // Narrow range: one label in the middle so the two prices don't overlap.
        <span
          className={`${label} ${center > 0.7 ? "-translate-x-full" : center < 0.3 ? "" : "-translate-x-1/2"}`}
          style={{ left: center > 0.7 ? pos(e.high) : center < 0.3 ? pos(e.low) : pos((e.low + e.high) / 2) }}
        >
          {formatPrice(e.low)} – {formatPrice(e.high)}
        </span>
      ) : (
        <>
          <span className={`${label} -translate-x-1/2`} style={{ left: pos(e.low) }}>
            {formatPrice(e.low)}
          </span>
          <span className={`${label} -translate-x-1/2`} style={{ left: pos(e.high) }}>
            {formatPrice(e.high)}
          </span>
        </>
      )}
    </div>
  );
}

export function comparablesNote(e: MarketEstimate) {
  const sold = e.soldCount > 0 ? ` (ขายไปแล้ว ${formatNumber(e.soldCount)} คัน)` : "";
  return `เทียบจาก ${formatNumber(e.count)} คันรุ่นเดียวกัน ปี ±${e.yearSpan}${sold} ปรับตามปีและเลขไมล์แล้ว`;
}

/** "Price vs market" box for a listing (async, wrap in Suspense). Renders nothing without enough data. */
export async function MarketPriceBox({
  car,
}: {
  car: { id: string; brands: { slug: string }; model: string; year: number; mileage: number; price: number };
}) {
  const q = { brandSlug: car.brands.slug, model: car.model, year: car.year, mileage: car.mileage, excludeId: car.id };
  const cmp = await getMarketComparison({ ...q, price: car.price });
  if (!cmp) return null;
  const { estimate: e, points, cheaperThan } = cmp;
  const v = verdictOf(car.price, e);
  const diff = car.price - e.mid;

  // The normal range for a car of this year, slid along the mileage axis.
  const maxKm = Math.max(car.mileage, ...points.map((p) => p.mileage)) * 1.05;
  const band: BandPoint[] = Array.from({ length: 25 }, (_, i) => {
    const km = (maxKm * i) / 24;
    const f = mileageFactor(car.mileage, km);
    return { km, low: e.low * f, mid: e.mid * f, high: e.high * f };
  });
  const pct = Math.round(cheaperThan * 100);

  return (
    <section className="rounded-3xl border border-ln bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">ราคาเทียบตลาด</h2>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${verdictStyle[v]}`}>{verdictLabel[v]}</span>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="rounded-2xl bg-sf px-4 py-3 text-center sm:min-w-36">
          <p className="font-display text-3xl font-bold text-tx tabular-nums">{pct}%</p>
          <p className="text-xs text-mu">ถูกกว่ารถที่เทียบ</p>
        </div>
        <p className="text-sm text-tx">
          รถรุ่นนี้ในสภาพใกล้เคียงกันมักขายอยู่ที่{" "}
          <span className="font-semibold">
            {formatPrice(e.low)} – {formatPrice(e.high)}
          </span>
          {Math.abs(diff) >= 1000 && (
            <>
              {" "}
              · คันนี้{diff < 0 ? "ถูกกว่า" : "แพงกว่า"}ราคากลาง{" "}
              <span className={`font-semibold ${diff < 0 ? "text-emerald-700 dark:text-emerald-400" : ""}`}>
                ฿{formatNumber(Math.abs(diff))}
              </span>
            </>
          )}
        </p>
      </div>

      <MarketScatter
        points={points.map((p) => ({ ...p, sold: p.status === "sold" }))}
        band={band}
        target={{ price: car.price, mileage: car.mileage, year: car.year }}
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-mu">
        <span>{comparablesNote(e)}</span>
        <Link href={comparablesHref(q, e)} className="font-semibold text-ac2 hover:underline dark:text-ac">
          ดูคันที่ใกล้เคียง →
        </Link>
      </div>
    </section>
  );
}
