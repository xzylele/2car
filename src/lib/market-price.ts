import { createClient } from "@supabase/supabase-js";
import { type Car, type CarStatus, isDemoMode } from "./cars";
import { MOCK_CARS } from "./mock-cars";
import { slugify } from "./site";
import { supabaseAnonKey, supabaseUrl } from "./supabase/env";

// ---------------------------------------------------------------------------
// Market price from listings on 2car: same brand and model, a year or so either side.
// Each comparable car's price is adjusted to the target's year and mileage, then
// the middle half of those prices (25th–75th percentile) is the "normal" range.
// ---------------------------------------------------------------------------

/** Fewer comparable cars than this and there is no estimate. */
export const MIN_COMPARABLES = 3;
/** Typical value lost per year of age. */
const DEPRECIATION_PER_YEAR = 0.07;
/** Value lost per 10,000 km more on the clock, capped either way. */
const PER_10K_KM = 0.01;
const MAX_KM_ADJUST = 0.15;
/** Prices further than this from the median (and outside the range) get a verdict. */
const VERDICT_MARGIN = 0.05;
const YEAR_SPANS = [1, 2, 3];
const MAX_COMPARABLES = 40;
/** Listings older than this no longer say much about today's prices. */
const MAX_AGE_DAYS = 365;

export type Comparable = { id: string; year: number; price: number; mileage: number; status: CarStatus };
export type Target = { year: number; mileage?: number | null; excludeId?: string };

export type MarketEstimate = {
  count: number;
  low: number;
  mid: number;
  high: number;
  /** Comparable cars were within ± this many model years. */
  yearSpan: number;
  soldCount: number;
};

export type Verdict = "good" | "fair" | "high";

export const verdictLabel: Record<Verdict, string> = {
  good: "ต่ำกว่าราคาตลาด",
  fair: "ราคาตามตลาด",
  high: "สูงกว่าราคาตลาด",
};

const round1000 = (n: number) => Math.round(n / 1000) * 1000;

function quantile(sorted: number[], q: number) {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** A comparable car's price, as if it were the target's year and mileage. */
export function adjustedPrice(c: Pick<Comparable, "year" | "price" | "mileage">, t: Target) {
  let p = c.price * (1 + DEPRECIATION_PER_YEAR) ** (t.year - c.year);
  if (t.mileage != null) p *= mileageFactor(c.mileage, t.mileage);
  return p;
}

/** The same-model cars an estimate is based on: the narrowest year span with enough of them. */
export function pickComparables(comparables: Comparable[], t: Target) {
  const pool = comparables.filter((c) => c.id !== t.excludeId && c.price > 0);
  for (const span of YEAR_SPANS) {
    const near = pool.filter((c) => Math.abs(c.year - t.year) <= span).slice(0, MAX_COMPARABLES);
    if (near.length >= MIN_COMPARABLES) return { near, span };
  }
  return null;
}

/** Price multiplier for a car of the same year with `km` on the clock instead of `fromKm`. */
export function mileageFactor(fromKm: number, km: number) {
  const d = ((fromKm - km) / 10_000) * PER_10K_KM;
  return 1 + Math.max(-MAX_KM_ADJUST, Math.min(MAX_KM_ADJUST, d));
}

/** Pure estimate from a list of same-model cars (any years); null when there are too few. */
export function estimate(comparables: Comparable[], t: Target): MarketEstimate | null {
  const picked = pickComparables(comparables, t);
  if (picked) {
    const { near, span } = picked;
    const prices = near.map((c) => adjustedPrice(c, t)).sort((a, b) => a - b);
    return {
      count: near.length,
      low: round1000(quantile(prices, 0.25)),
      mid: round1000(quantile(prices, 0.5)),
      high: round1000(quantile(prices, 0.75)),
      yearSpan: span,
      soldCount: near.filter((c) => c.status === "sold").length,
    };
  }
  return null;
}

export function verdict(price: number, e: MarketEstimate): Verdict {
  const diff = (price - e.mid) / e.mid;
  if (price < e.low && diff <= -VERDICT_MARGIN) return "good";
  if (price > e.high && diff >= VERDICT_MARGIN) return "high";
  return "fair";
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------
type Row = Comparable & { model: string; brand: string };

const client = () => createClient(supabaseUrl!, supabaseAnonKey!, { auth: { persistSession: false } });

/** Listed or sold cars of these brands (by slug) from the last year, newest first. */
async function fetchRows(brandSlugs: string[], years: [number, number]): Promise<Row[]> {
  const span = YEAR_SPANS.at(-1)!;
  const [minYear, maxYear] = [years[0] - span, years[1] + span];
  if (isDemoMode) {
    return MOCK_CARS.filter(
      (c) => brandSlugs.includes(c.brands.slug) && c.year >= minYear && c.year <= maxYear && c.status !== "draft",
    ).map((c) => ({ ...c, brand: c.brands.slug }));
  }
  const since = new Date(Date.now() - MAX_AGE_DAYS * 86_400_000).toISOString();
  const { data, error } = await client()
    .from("cars")
    .select("id, model, year, price, mileage, status, brands!inner(slug)")
    .in("brands.slug", brandSlugs)
    .in("status", ["active", "reserved", "sold"])
    .gte("year", minYear)
    .lte("year", maxYear)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) return [];
  return ((data ?? []) as unknown as (Comparable & { model: string; brands: { slug: string } })[]).map((r) => ({
    ...r,
    brand: r.brands.slug,
  }));
}

export type MarketQuery = { brandSlug: string; model: string; year: number; mileage?: number | null; excludeId?: string };

/** Market estimate for one car (brand slug + model name + year). */
export async function getMarketEstimate(q: MarketQuery) {
  const model = slugify(q.model);
  if (!q.brandSlug || !model || !q.year) return null;
  const rows = await fetchRows([q.brandSlug], [q.year, q.year]);
  return estimate(
    rows.filter((r) => slugify(r.model) === model),
    q,
  );
}

export type MarketPoint = Pick<Comparable, "id" | "year" | "mileage" | "price" | "status">;
export type MarketComparison = {
  estimate: MarketEstimate;
  points: MarketPoint[];
  /** Share of the comparable cars whose adjusted price is above this price (0–1). */
  cheaperThan: number;
};

/** Estimate plus the cars behind it, for the scatter chart on a listing. */
export async function getMarketComparison(q: MarketQuery & { price: number }): Promise<MarketComparison | null> {
  const model = slugify(q.model);
  if (!q.brandSlug || !model || !q.year) return null;
  const rows = (await fetchRows([q.brandSlug], [q.year, q.year])).filter((r) => slugify(r.model) === model);
  const e = estimate(rows, q);
  const picked = pickComparables(rows, q);
  if (!e || !picked) return null;
  const above = picked.near.filter((c) => adjustedPrice(c, q) > q.price).length;
  return {
    estimate: e,
    points: picked.near.map(({ id, year, mileage, price, status }) => ({ id, year, mileage, price, status })),
    cheaperThan: above / picked.near.length,
  };
}

type MarketCar = Pick<Car, "id" | "brands" | "model" | "year" | "price" | "mileage">;

/** Market estimates for many cars in one query: only cars with enough comparables get one. */
async function marketEstimates(cars: MarketCar[]) {
  const out = new Map<string, MarketEstimate>();
  if (cars.length === 0) return out;
  const years = cars.map((c) => c.year);
  const rows = await fetchRows([...new Set(cars.map((c) => c.brands.slug))], [Math.min(...years), Math.max(...years)]);
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = `${r.brand}/${slugify(r.model)}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const c of cars) {
    const e = estimate(groups.get(`${c.brands.slug}/${slugify(c.model)}`) ?? [], {
      year: c.year,
      mileage: c.mileage,
      excludeId: c.id,
    });
    if (e) out.set(c.id, e);
  }
  return out;
}

/** Verdicts for a page of cards in one query: only cars with enough comparables get one. */
export async function marketVerdicts(cars: MarketCar[]) {
  const estimates = await marketEstimates(cars);
  const out = new Map<string, Verdict>();
  for (const c of cars) {
    const e = estimates.get(c.id);
    if (e) out.set(c.id, verdict(c.price, e));
  }
  return out;
}

/** Price relative to the market median (0.6 = 40% below) for cars that have an estimate. */
export async function marketRatios(cars: MarketCar[]) {
  const estimates = await marketEstimates(cars);
  const out = new Map<string, { ratio: number; mid: number }>();
  for (const c of cars) {
    const e = estimates.get(c.id);
    if (e && e.mid > 0) out.set(c.id, { ratio: c.price / e.mid, mid: e.mid });
  }
  return out;
}

/** Link to the comparable listings on the search page. */
export function comparablesHref(q: { brandSlug: string; model: string; year: number }, e: Pick<MarketEstimate, "yearSpan">) {
  const p = new URLSearchParams({
    brand: q.brandSlug,
    q: q.model,
    minYear: String(q.year - e.yearSpan),
    maxYear: String(q.year + e.yearSpan),
  });
  return `/cars?${p}`;
}
