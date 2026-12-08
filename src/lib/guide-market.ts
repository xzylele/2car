import { createClient } from "@supabase/supabase-js";
import { isDemoMode } from "./cars";
import type { Guide } from "./guides";
import { supabaseAnonKey, supabaseUrl } from "./supabase/env";

// Prices of one model on 2car: listings and sold cars posted in the last year (expired listings
// still say what sellers asked).

type Row = { year: number; price: number; mileage: number; status: string; expires_at: string | null };

export type YearPrice = { year: number; count: number; low: number; mid: number; high: number; mileage: number };

export type GuideMarket = {
  /** Listings on sale now. */
  live: number;
  /** Listings used for prices (on sale + sold in the last year). */
  sample: number;
  mid: number | null;
  low: number | null;
  high: number | null;
  mileage: number | null;
  years: YearPrice[];
};

/** Fewer listings than this in a year: show the count but no price range. */
export const MIN_PER_YEAR = 2;

function quantile(sorted: number[], q: number) {
  if (sorted.length === 0) return 0;
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo));
}

export async function getGuideMarket(g: Guide, nowMs: number): Promise<GuideMarket> {
  const empty: GuideMarket = { live: 0, sample: 0, mid: null, low: null, high: null, mileage: null, years: [] };
  if (isDemoMode) return empty;
  const since = new Date(nowMs - 365 * 86_400_000).toISOString();
  const { data, error } = await createClient(supabaseUrl!, supabaseAnonKey!, { auth: { persistSession: false } })
    .from("cars")
    .select("year, price, mileage, status, expires_at, brands!inner(slug)")
    .eq("brands.slug", g.brandSlug)
    .or(g.match.map((p) => `model.ilike.${p.replace(/[,()]/g, "")}`).join(","))
    .in("status", ["active", "reserved", "sold"])
    .gte("created_at", since)
    .limit(1000);
  if (error || !data) return empty;
  const rows = data as unknown as Row[];
  if (rows.length === 0) return empty;

  const prices = rows.map((r) => r.price).sort((a, b) => a - b);
  const kms = rows.map((r) => r.mileage).sort((a, b) => a - b);
  const byYear = new Map<number, Row[]>();
  for (const r of rows) byYear.set(r.year, [...(byYear.get(r.year) ?? []), r]);

  return {
    live: rows.filter((r) => r.status !== "sold" && (!r.expires_at || new Date(r.expires_at).getTime() > nowMs)).length,
    sample: rows.length,
    mid: quantile(prices, 0.5),
    low: quantile(prices, 0.1),
    high: quantile(prices, 0.9),
    mileage: quantile(kms, 0.5),
    years: [...byYear.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, list]) => {
        const p = list.map((r) => r.price).sort((a, b) => a - b);
        const k = list.map((r) => r.mileage).sort((a, b) => a - b);
        return { year, count: list.length, low: p[0], mid: quantile(p, 0.5), high: p.at(-1)!, mileage: quantile(k, 0.5) };
      }),
  };
}
