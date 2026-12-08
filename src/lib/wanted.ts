// ---------------------------------------------------------------------------
// "ประกาศขอซื้อ" (wanted ads, 0019_wanted.sql): a buyer says what they want and the
// budget; sellers offer one of their live cars, which opens a chat with the buyer.
// ---------------------------------------------------------------------------
import {
  type BodyType,
  type Brand,
  type Car,
  type CarFilters,
  type FuelType,
  type Transmission,
  bodyTypeLabel,
  fuelLabel,
  transmissionLabel,
} from "./cars";
import { formatNumber, formatPrice } from "./format";
import { PROVINCES } from "./provinces";

export type WantedStatus = "open" | "found" | "closed";

export type WantedAd = {
  id: string;
  user_id: string;
  brand_id: number | null;
  model: string | null;
  body_type: BodyType | null;
  transmission: Transmission | null;
  fuel: FuelType | null;
  min_year: number | null;
  max_year: number | null;
  max_price: number;
  max_mileage: number | null;
  province: string | null;
  note: string | null;
  status: WantedStatus;
  offer_count: number;
  expires_at: string;
  created_at: string;
  updated_at: string;
  brands?: Pick<Brand, "name" | "slug"> | null;
  profiles?: { display_name: string | null; avatar_path: string | null; province: string | null } | null;
};

export const WANTED_SELECT = "*, brands(name, slug), profiles!wanted_ads_user_id_fkey(display_name, avatar_path, province)";

export const MAX_OPEN_WANTED = 3;
/** A car may be offered when its price is at most this much over the budget (same rule as the SQL). */
export const OVER_BUDGET = 1.15;

export const wantedStatusLabel: Record<WantedStatus, string> = {
  open: "กำลังหา",
  found: "ได้รถแล้ว",
  closed: "ปิดประกาศ",
};

/** "Honda City", "รถกระบะ", "รถทุกแบบ" */
export function wantedTitle(ad: Pick<WantedAd, "brands" | "model" | "body_type">) {
  const name = [ad.brands?.name, ad.model].filter(Boolean).join(" ");
  if (name) return name;
  if (ad.body_type) return `รถ${bodyTypeLabel[ad.body_type]}`;
  return "รถมือสองงบตามนี้";
}

/** Short spec chips, e.g. ["ปี 2018–2021", "ไม่เกิน 100,000 กม.", "เกียร์อัตโนมัติ"]. */
export function wantedSpecs(ad: WantedAd) {
  const out: string[] = [];
  if (ad.body_type && (ad.brands || ad.model)) out.push(bodyTypeLabel[ad.body_type]);
  if (ad.min_year && ad.max_year) out.push(ad.min_year === ad.max_year ? `ปี ${ad.min_year}` : `ปี ${ad.min_year}–${ad.max_year}`);
  else if (ad.min_year) out.push(`ปี ${ad.min_year} ขึ้นไป`);
  else if (ad.max_year) out.push(`ปีไม่เกิน ${ad.max_year}`);
  if (ad.max_mileage) out.push(`ไม่เกิน ${formatNumber(ad.max_mileage)} กม.`);
  if (ad.transmission) out.push(transmissionLabel[ad.transmission]);
  if (ad.fuel) out.push(fuelLabel[ad.fuel]);
  return out;
}

export const budgetLabel = (ad: Pick<WantedAd, "max_price">) => `งบไม่เกิน ${formatPrice(ad.max_price)}`;

/** Search filters for cars on the site that fit the ad (the buyer's "รถที่ตรงกับประกาศ"). */
export function wantedFilters(ad: WantedAd): CarFilters {
  return {
    brand: ad.brands?.slug,
    q: ad.model ?? undefined,
    body: ad.body_type ?? undefined,
    transmission: ad.transmission ?? undefined,
    fuel: ad.fuel ?? undefined,
    minYear: ad.min_year ?? undefined,
    maxYear: ad.max_year ?? undefined,
    maxPrice: ad.max_price,
    province: ad.province ?? undefined,
  };
}

/** /cars?… for the same search. */
export function wantedSearchHref(ad: WantedAd) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(wantedFilters(ad))) if (v !== undefined) p.set(k, String(v));
  return `/cars?${p}`;
}

type MatchCar = Pick<Car, "model" | "sub_model" | "year" | "price" | "mileage" | "transmission" | "fuel" | "body_type" | "province"> & {
  brand_id?: number;
  brands?: Pick<Brand, "slug"> | null;
};

/**
 * How well a car fits an ad. `ok`: the SQL lets the seller offer it (brand, body, price
 * within 15% of the budget). `misses`: the softer things that do not fit, in Thai.
 */
export function matchCar(ad: WantedAd, car: MatchCar) {
  const brandOk = ad.brand_id == null || car.brand_id === ad.brand_id || (!!ad.brands && car.brands?.slug === ad.brands.slug);
  const bodyOk = !ad.body_type || car.body_type === ad.body_type;
  const priceOk = car.price <= ad.max_price * OVER_BUDGET;
  const misses: string[] = [];
  if (ad.model && !`${car.model} ${car.sub_model ?? ""}`.toLowerCase().includes(ad.model.toLowerCase())) misses.push("รุ่นไม่ตรง");
  if (car.price > ad.max_price) misses.push("เกินงบ");
  if ((ad.min_year && car.year < ad.min_year) || (ad.max_year && car.year > ad.max_year)) misses.push("ปีไม่ตรง");
  if (ad.max_mileage && car.mileage > ad.max_mileage) misses.push("ไมล์เกิน");
  if (ad.transmission && car.transmission !== ad.transmission) misses.push("เกียร์ไม่ตรง");
  if (ad.fuel && car.fuel !== ad.fuel) misses.push("เชื้อเพลิงไม่ตรง");
  if (ad.province && car.province !== ad.province) misses.push("คนละจังหวัด");
  return { ok: brandOk && bodyOk && priceOk, misses };
}

export function isLive(ad: Pick<WantedAd, "status" | "expires_at">, now: number) {
  return ad.status === "open" && new Date(ad.expires_at).getTime() > now;
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------
export type WantedField =
  | "brand_id"
  | "model"
  | "body_type"
  | "transmission"
  | "fuel"
  | "min_year"
  | "max_year"
  | "max_price"
  | "max_mileage"
  | "province"
  | "note";

export type WantedInput = {
  brand_id: number | null;
  model: string | null;
  body_type: BodyType | null;
  transmission: Transmission | null;
  fuel: FuelType | null;
  min_year: number | null;
  max_year: number | null;
  max_price: number;
  max_mileage: number | null;
  province: string | null;
  note: string | null;
};

const BODIES = Object.keys(bodyTypeLabel) as BodyType[];
const FUELS = Object.keys(fuelLabel) as FuelType[];

/** Checks the form; returns the row to save or the errors per field (Thai). */
export function parseWantedForm(fd: FormData, brandIds: number[], thisYear: number) {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const n = (k: string) => {
    const v = s(k).replace(/[,\s฿]/g, "");
    return v ? Number(v) : null;
  };
  const errors: Partial<Record<WantedField, string>> = {};

  const brandRaw = n("brand_id");
  const brand_id = brandRaw && brandIds.includes(brandRaw) ? brandRaw : null;
  const model = s("model").slice(0, 60) || null;
  const body = s("body_type");
  const tr = s("transmission");
  const fuel = s("fuel");
  const province = s("province");
  const note = s("note") || null;

  const min_year = n("min_year");
  const max_year = n("max_year");
  for (const [k, y] of [["min_year", min_year], ["max_year", max_year]] as const) {
    if (y !== null && (!Number.isInteger(y) || y < 1970 || y > thisYear + 1)) errors[k] = "ปีไม่ถูกต้อง";
  }
  if (min_year && max_year && min_year > max_year) errors.max_year = "ปีสูงสุดต้องไม่น้อยกว่าปีต่ำสุด";

  const max_price = n("max_price");
  if (max_price === null) errors.max_price = "ใส่งบสูงสุด";
  else if (!Number.isFinite(max_price) || max_price < 10000 || max_price > 50000000) errors.max_price = "งบต้องอยู่ระหว่าง ฿10,000 ถึง ฿50,000,000";

  const max_mileage = n("max_mileage");
  if (max_mileage !== null && (!Number.isFinite(max_mileage) || max_mileage < 1000 || max_mileage > 1000000))
    errors.max_mileage = "เลขไมล์ต้องอยู่ระหว่าง 1,000 ถึง 1,000,000";

  if (!brand_id && !model && !body) errors.brand_id = "เลือกยี่ห้อ ใส่รุ่น หรือเลือกประเภทรถอย่างน้อยหนึ่งอย่าง";
  if (note && note.length > 500) errors.note = "ยาวได้ไม่เกิน 500 ตัวอักษร";

  const input: WantedInput = {
    brand_id,
    model,
    body_type: BODIES.includes(body as BodyType) ? (body as BodyType) : null,
    transmission: tr === "auto" || tr === "manual" ? tr : null,
    fuel: FUELS.includes(fuel as FuelType) ? (fuel as FuelType) : null,
    min_year,
    max_year,
    max_price: Math.round(max_price ?? 0),
    max_mileage: max_mileage === null ? null : Math.round(max_mileage),
    province: (PROVINCES as readonly string[]).includes(province) ? province : null,
    note,
  };
  return { input, errors };
}
