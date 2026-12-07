import { type Brand, type CarFilters, bodyTypeLabel, fuelLabel, parseFilters, transmissionLabel } from "./cars";
import { formatNumber } from "./format";

export const MAX_SAVED_SEARCHES = 20;

// URL keys a saved search keeps, in a fixed order so the same search always gives the same string.
const KEYS = [
  "brand",
  "q",
  "minPrice",
  "maxPrice",
  "minYear",
  "maxYear",
  "transmission",
  "fuel",
  "body",
  "province",
  "verified",
] as const satisfies readonly (keyof CarFilters)[];

export type SavedSearch = {
  id: string;
  query: string;
  name: string;
  last_seen_at: string;
  created_at: string;
};

/** Canonical query string for the filters (no page or sort). Empty when nothing is filtered. */
export function searchQuery(filters: CarFilters) {
  const params = new URLSearchParams();
  for (const k of KEYS) {
    const v = filters[k];
    if (v === true) params.set(k, "1");
    else if (v !== undefined && v !== "" && v !== false) params.set(k, String(v));
  }
  return params.toString();
}

/** Parse a stored query string back into filters (only the saved keys). */
export function filtersFromQuery(query: string): CarFilters {
  const sp = Object.fromEntries(new URLSearchParams(query));
  const f = parseFilters(sp);
  const out: CarFilters = {};
  for (const k of KEYS) if (f[k] !== undefined) (out as Record<string, unknown>)[k] = f[k];
  return out;
}

const baht = (n: number) => `฿${formatNumber(n)}`;

/** Short Thai label, e.g. "Toyota · SUV / PPV · ไม่เกิน ฿600,000 · กรุงเทพมหานคร". */
export function describeSearch(f: CarFilters, brands: Pick<Brand, "slug" | "name">[]) {
  const parts: string[] = [];
  if (f.brand) parts.push(brands.find((b) => b.slug === f.brand)?.name ?? f.brand);
  if (f.q) parts.push(`"${f.q}"`);
  if (f.body) parts.push(bodyTypeLabel[f.body]);
  if (f.minPrice && f.maxPrice) parts.push(`${baht(f.minPrice)}–${baht(f.maxPrice)}`);
  else if (f.maxPrice) parts.push(`ไม่เกิน ${baht(f.maxPrice)}`);
  else if (f.minPrice) parts.push(`ตั้งแต่ ${baht(f.minPrice)}`);
  if (f.minYear && f.maxYear) parts.push(`ปี ${f.minYear}–${f.maxYear}`);
  else if (f.minYear) parts.push(`ปี ${f.minYear} ขึ้นไป`);
  else if (f.maxYear) parts.push(`ปีไม่เกิน ${f.maxYear}`);
  if (f.transmission) parts.push(transmissionLabel[f.transmission]);
  if (f.fuel) parts.push(fuelLabel[f.fuel]);
  if (f.province) parts.push(f.province);
  if (f.verified) parts.push("ผู้ขายแนะนำ");
  return parts.join(" · ") || "รถทั้งหมด";
}
