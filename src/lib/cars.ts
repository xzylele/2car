import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { MOCK_BRANDS, MOCK_CARS, getMockCar, getMockSeller, listMockCars } from "./mock-cars";
import type { Condition } from "./condition";
import { type LatLng, WITHIN_KM, carPoint, distanceKm, provincesNear } from "./geo";
import { PROVINCES } from "./provinces";
import { slugify } from "./site";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "./supabase/env";

// Demo mode: no Supabase keys yet, so pages show sample cars from mock-cars.ts.
export const isDemoMode = !isSupabaseConfigured;

// ---------------------------------------------------------------------------
// Types (mirror supabase/migrations/0001_init.sql)
// Later: replace with `npx supabase gen types typescript` output.
// ---------------------------------------------------------------------------
export type Transmission = "auto" | "manual";
export type FuelType = "gasoline" | "diesel" | "hybrid" | "ev" | "lpg_cng";
export type BodyType = "sedan" | "hatchback" | "suv" | "pickup" | "van" | "coupe" | "other";
export type CarStatus = "draft" | "active" | "reserved" | "sold";

export type Brand = { id: number; name: string; slug: string };

export type CarImage = { storage_path: string; sort_order: number };

export type Car = {
  id: string;
  model: string;
  sub_model: string | null;
  year: number;
  price: number;
  mileage: number;
  transmission: Transmission;
  fuel: FuelType;
  body_type: BodyType;
  color: string | null;
  province: string;
  description: string | null;
  status: CarStatus;
  view_count: number;
  created_at: string;
  /** Price before the latest cut(s); set by the database (0005_saved_searches.sql). */
  previous_price?: number | null;
  price_dropped_at?: string | null;
  /** When the listing last went to the top of "latest" (creation or bump). */
  listed_at?: string;
  bumped_at?: string | null;
  /** Listings expire 60 days after going live unless renewed (0014_listing_expiry.sql). */
  expires_at?: string;
  /** Computed by the database: expires_at has passed. Public lists leave these out. */
  expired?: boolean;
  /** Featured by an admin until featured_until; computed by the database (0022_featured.sql). */
  featured?: boolean;
  featured_until?: string | null;
  /** End of the running quick-sale auction; computed by the database (0025_auctions.sql). */
  auction_ends_at?: string | null;
  trust?: { verified_at: string | null } | null;
  /** Seller's condition checklist (0017_car_condition.sql); see src/lib/condition.ts. */
  condition?: Condition | null;
  condition_updated_at?: string | null;
  /** Straight-line km from the visitor, filled in by searches near a place. */
  distance_km?: number;
  /** Price vs similar listings, filled in by pages that show it (src/lib/market-price.ts). */
  market?: "good" | "fair" | "high";
  brands: Pick<Brand, "name" | "slug">;
  car_images: CarImage[];
};

export type Seller = {
  display_name: string | null;
  phone: string | null;
  line_id: string | null;
  province: string | null;
  avatar_path?: string | null;
  verified_at?: string | null;
  /** Shop page at /shop/<slug> (0016_seller_tools.sql). */
  shop_slug?: string | null;
  shop_about?: string | null;
  shop_hours?: string | null;
  shop_address?: string | null;
  shop_banner_path?: string | null;
  /** Shop pin on the map (0018_map.sql). */
  shop_lat?: number | null;
  shop_lng?: number | null;
};

export type CarWithSeller = Car & { seller_id: string; profiles: Seller };

export type SellerProfile = Seller & { id: string; created_at: string };

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------
export const transmissionLabel: Record<Transmission, string> = {
  auto: "เกียร์อัตโนมัติ",
  manual: "เกียร์ธรรมดา",
};

export const fuelLabel: Record<FuelType, string> = {
  gasoline: "เบนซิน",
  diesel: "ดีเซล",
  hybrid: "ไฮบริด",
  ev: "ไฟฟ้า (EV)",
  lpg_cng: "LPG / CNG",
};

export const bodyTypeLabel: Record<BodyType, string> = {
  sedan: "เก๋ง",
  hatchback: "แฮทช์แบ็ก",
  suv: "SUV / PPV",
  pickup: "กระบะ",
  van: "รถตู้",
  coupe: "คูเป้",
  other: "อื่นๆ",
};

export const statusLabel: Record<CarStatus, string> = {
  draft: "ฉบับร่าง",
  active: "พร้อมขาย",
  reserved: "ติดจอง",
  sold: "ขายแล้ว",
};

// ---------------------------------------------------------------------------
// Queries (public, anonymous reads — RLS decides what is visible)
// ---------------------------------------------------------------------------
function publicClient() {
  return createSupabaseClient(supabaseUrl!, supabaseAnonKey!, {
    auth: { persistSession: false },
  });
}

// "*" so newer columns (previous_price, ...) come through once their migration has run.
// trust: just the "recommended seller" flag for cards (0007_seller_trust.sql).
// expired: computed field from 0014_listing_expiry.sql.
export const CAR_LIST_SELECT =
  "*, expired, featured, auction_ends_at, brands!inner(name, slug), car_images(storage_path, sort_order), trust:profiles!cars_seller_id_fkey!inner(verified_at)";

export const PAGE_SIZE = 24;

export type CarFilters = {
  brand?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  transmission?: Transmission;
  fuel?: FuelType;
  body?: BodyType;
  province?: string;
  /** Only sellers an admin marked as recommended. */
  verified?: boolean;
  /** Seller declared no major crash and no flood (0017_car_condition.sql). */
  clean?: boolean;
  /** Near "me" (the visitor's saved position) or near a province's town. */
  near?: string;
  /** Radius for `near`, km. */
  within?: number;
  /** The resolved point for `near` (set by the page: "me" lives in a cookie, not the URL). */
  nearPoint?: LatLng;
  sort?: "latest" | "price_asc" | "price_desc" | "mileage_asc" | "year_desc" | "near";
  page?: number;
  /** Model names as ILIKE patterns, any of them (used by /guides); not read from the URL query. */
  modelPatterns?: string[];
  /** Exact model match by slug (used by /brands/[slug]/[model]); not read from the URL query. */
  modelSlug?: string;
  /** Exclude one car (used by "similar cars"). */
  excludeId?: string;
  /** Only this seller's cars (used by /sellers/[id]). */
  sellerId?: string;
  /** Only cars listed after this ISO time (used by saved searches); not read from the URL query. */
  createdAfter?: string;
  /** Only featured listings (home page "รถแนะนำ"). */
  featuredOnly?: boolean;
  /** Only cars in a running auction ("auction=1"). */
  auction?: boolean;
  /** Newest first without lifting featured listings (home "รถลงใหม่ล่าสุด" has its own featured row). */
  plainLatest?: boolean;
};

export async function listCars(filters: CarFilters = {}, limit = PAGE_SIZE) {
  if (isDemoMode) return listMockCars(filters, limit);

  const page = Math.max(1, filters.page ?? 1);
  let query = publicClient()
    .from("cars")
    .select(CAR_LIST_SELECT, { count: "exact" })
    .in("status", ["active", "reserved"])
    .is("expired", false);

  if (filters.brand) query = query.eq("brands.slug", filters.brand);
  if (filters.q) {
    const q = filters.q.replace(/[%,()]/g, " ").trim();
    if (q) query = query.or(`model.ilike.%${q}%,sub_model.ilike.%${q}%`);
  }
  if (filters.minPrice) query = query.gte("price", filters.minPrice);
  if (filters.maxPrice) query = query.lte("price", filters.maxPrice);
  if (filters.minYear) query = query.gte("year", filters.minYear);
  if (filters.maxYear) query = query.lte("year", filters.maxYear);
  if (filters.transmission) query = query.eq("transmission", filters.transmission);
  if (filters.fuel) query = query.eq("fuel", filters.fuel);
  if (filters.body) query = query.eq("body_type", filters.body);
  if (filters.province) query = query.eq("province", filters.province);
  if (filters.verified) query = query.not("trust.verified_at", "is", null);
  if (filters.clean) {
    query = query.eq("condition->items->>no_major_crash", "yes").eq("condition->items->>no_flood", "yes");
  }
  // "d-max" matches "D-Max" and "D Max": "_" is a single-character wildcard in ILIKE.
  if (filters.modelSlug) query = query.ilike("model", filters.modelSlug.replace(/[%_\\]/g, "").replace(/-/g, "_"));
  if (filters.nearPoint) {
    query = query.in("province", provincesNear(filters.nearPoint, filters.within ?? 50));
  }
  if (filters.modelPatterns?.length) {
    query = query.or(filters.modelPatterns.map((p) => `model.ilike.${p.replace(/[,()]/g, "")}`).join(","));
  }
  if (filters.excludeId) query = query.neq("id", filters.excludeId);
  if (filters.sellerId) query = query.eq("seller_id", filters.sellerId);
  if (filters.createdAfter) query = query.gt("created_at", filters.createdAfter);
  if (filters.featuredOnly) query = query.is("featured", true);
  if (filters.auction) query = query.not("auction_ends_at", "is", null);

  switch (filters.sort) {
    case "price_asc":
      query = query.order("price", { ascending: true });
      break;
    case "price_desc":
      query = query.order("price", { ascending: false });
      break;
    case "mileage_asc":
      query = query.order("mileage", { ascending: true });
      break;
    case "year_desc":
      query = query.order("year", { ascending: false });
      break;
    default:
      // Auctions: closing soonest first.
      if (filters.auction) query = query.order("auction_ends_at", { ascending: true });
      // Featured listings first (0022_featured.sql), then newest:
      // listed_at = created_at, or the last time the seller bumped the listing (0006_seller_stats.sql).
      if (!filters.plainLatest) query = query.order("featured", { ascending: false });
      query = query.order("listed_at", { ascending: false });
  }

  const from = (page - 1) * limit;
  const point = filters.nearPoint;

  // Nearest first: distance is not a column, so take the nearest provinces' cars and sort here.
  if (point && filters.sort === "near") {
    const { data, count, error } = await query.range(0, NEAR_CAP - 1);
    if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
    const all = await withDistances((data ?? []) as unknown as Car[], point);
    all.sort((a, b) => (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9));
    return { cars: all.slice(from, from + limit), total: Math.min(count ?? 0, NEAR_CAP) };
  }

  const { data, count, error } = await query.range(from, from + limit - 1);
  if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
  const cars = (data ?? []) as unknown as Car[];
  return { cars: point ? await withDistances(cars, point) : cars, total: count ?? 0 };
}

/** Most cars sorted by distance at once (a few nearby provinces rarely have more). */
const NEAR_CAP = 300;

/** Adds distance_km: from the dealer's shop pin when set (0018_map.sql), else the province town. */
async function withDistances(cars: Car[], from: LatLng): Promise<Car[]> {
  const sellerIds = [...new Set(cars.map((c) => (c as Car & { seller_id?: string }).seller_id).filter(Boolean))] as string[];
  const pins = new Map<string, LatLng>();
  if (sellerIds.length) {
    const { data, error } = await publicClient()
      .from("profiles")
      .select("id, shop_lat, shop_lng")
      .in("id", sellerIds)
      .not("shop_lat", "is", null);
    if (!error) {
      for (const r of (data ?? []) as { id: string; shop_lat: number; shop_lng: number }[]) {
        pins.set(r.id, { lat: r.shop_lat, lng: r.shop_lng });
      }
    }
  }
  return cars.map((c) => {
    const at = carPoint(c.province, pins.get((c as Car & { seller_id?: string }).seller_id ?? ""));
    return at ? { ...c, distance_km: distanceKm(from, at) } : c;
  });
}

/**
 * Phone and LINE live in profile_contacts (0020_security_hardening.sql), readable only while
 * the seller has a listing on sale or a shop, so they are embedded next to the profile.
 */
export const CONTACT_EMBED = "contact:profile_contacts(phone, line_id)";
type Contact = { phone: string | null; line_id: string | null };
export type WithContact<T> = Omit<T, "phone" | "line_id"> & { contact?: Contact | null };

export function flattenContact<T extends { contact?: Contact | null }>(p: T): Omit<T, "contact"> & Contact {
  const { contact, ...rest } = p;
  return { ...rest, phone: contact?.phone ?? null, line_id: contact?.line_id ?? null };
}

export async function getCar(id: string): Promise<CarWithSeller | null> {
  if (isDemoMode) return getMockCar(id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const { data, error } = await publicClient()
    .from("cars")
    // cars↔profiles is linked twice (seller_id and via favorites): name the FK to use.
    .select(`${CAR_LIST_SELECT}, profiles!cars_seller_id_fkey(*, ${CONTACT_EMBED})`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
  if (!data) return null;
  const car = data as unknown as CarWithSeller & { profiles: WithContact<Seller> | null };
  return { ...car, profiles: car.profiles && flattenContact(car.profiles) } as CarWithSeller;
}

// Public listings by id, returned in the order the ids were given (unknown/hidden ids are dropped).
export async function getCarsByIds(ids: string[]): Promise<Car[]> {
  const valid = [...new Set(ids)].filter((id) => /^[0-9a-f-]{36}$/i.test(id) || isDemoMode).slice(0, 3);
  if (valid.length === 0) return [];
  let cars: Car[];
  if (isDemoMode) {
    cars = MOCK_CARS.filter((c) => valid.includes(c.id));
  } else {
    const { data, error } = await publicClient().from("cars").select(CAR_LIST_SELECT).in("id", valid);
    if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
    cars = (data ?? []) as unknown as Car[];
  }
  return valid.map((id) => cars.find((c) => c.id === id)).filter((c): c is Car => !!c);
}

export async function getSeller(id: string): Promise<SellerProfile | null> {
  if (isDemoMode) return getMockSeller(id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await publicClient()
    .from("profiles")
    .select(`*, ${CONTACT_EMBED}`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
  return data && (flattenContact(data as WithContact<SellerProfile>) as SellerProfile);
}

/** Shop addresses: 3–30 of a-z 0-9 and "-", not starting or ending with "-" (same check as in SQL). */
export const SHOP_SLUG_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

/** The seller whose shop page is /shop/<slug>, or null (no such shop, or 0016 not run yet). */
export async function getShop(slug: string): Promise<SellerProfile | null> {
  if (isDemoMode || !SHOP_SLUG_RE.test(slug)) return null;
  const { data, error } = await publicClient().from("profiles").select(`*, ${CONTACT_EMBED}`).eq("shop_slug", slug).maybeSingle();
  if (error) return null;
  return data && (flattenContact(data as WithContact<SellerProfile>) as SellerProfile);
}

/** Every shop slug, for the sitemap (empty before 0016 is run). */
export async function getShopSlugs(): Promise<string[]> {
  if (isDemoMode) return [];
  const { data, error } = await publicClient()
    .from("profiles")
    .select("shop_slug")
    .not("shop_slug", "is", null)
    .limit(5000);
  if (error) return [];
  return (data ?? []).map((r) => r.shop_slug as string);
}

export async function incrementCarView(id: string) {
  if (isDemoMode) return;
  await publicClient().rpc("increment_car_view", { p_car_id: id });
}

export async function getBrands() {
  if (isDemoMode) return MOCK_BRANDS;
  const { data, error } = await publicClient()
    .from("brands")
    .select("id, name, slug")
    .order("name");
  if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
  return (data ?? []) as Brand[];
}

// Distinct models with listings for one brand, e.g. [{ name: "Civic", slug: "civic", count: 3 }].
export async function getBrandModels(brandSlug: string) {
  let rows: { model: string }[];
  if (isDemoMode) {
    rows = (await listMockCars({ brand: brandSlug }, 1000)).cars;
  } else {
    const { data, error } = await publicClient()
      .from("cars")
      .select("model, brands!inner(slug)")
      .eq("brands.slug", brandSlug)
      .in("status", ["active", "reserved"])
      .is("expired", false)
      .limit(2000);
    if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
    rows = (data ?? []) as { model: string }[];
  }
  const map = new Map<string, { name: string; slug: string; count: number }>();
  for (const { model } of rows) {
    const slug = slugify(model);
    const entry = map.get(slug) ?? { name: model, slug, count: 0 };
    entry.count++;
    map.set(slug, entry);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

// Everything the sitemap lists: brand pages, brand/model pages and every live listing.
export async function getSitemapData() {
  let cars: { id: string; updated_at: string; model: string; brand: string; seller: string }[];
  if (isDemoMode) {
    cars = ((await listMockCars({}, 1000)).cars as CarWithSeller[]).map((c) => ({
      id: c.id,
      updated_at: c.created_at,
      model: c.model,
      brand: c.brands.slug,
      seller: c.seller_id,
    }));
  } else {
    const { data, error } = await publicClient()
      .from("cars")
      .select("id, updated_at, model, seller_id, brands!inner(slug)")
      .in("status", ["active", "reserved"])
      .is("expired", false)
      .order("updated_at", { ascending: false })
      .limit(45000);
    if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
    type Row = { id: string; updated_at: string; model: string; seller_id: string; brands: { slug: string } };
    cars = ((data ?? []) as unknown as Row[]).map((c) => ({
      id: c.id,
      updated_at: c.updated_at,
      model: c.model,
      brand: c.brands.slug,
      seller: c.seller_id,
    }));
  }
  const brands = [...new Set(cars.map((c) => c.brand))];
  const models = [
    ...new Map(cars.map((c) => [`${c.brand}/${slugify(c.model)}`, { brand: c.brand, model: slugify(c.model) }])).values(),
  ];
  return { brands, models, cars };
}

/** How much the price was cut (0 when it was not). */
export function priceDrop(car: Pick<Car, "price" | "previous_price">) {
  return car.previous_price && car.previous_price > car.price ? car.previous_price - car.price : 0;
}

export function sortedImages(car: Pick<Car, "car_images">) {
  return [...(car.car_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
}

export function carTitle(car: Pick<Car, "brands" | "model" | "sub_model" | "year">) {
  return [car.year, car.brands?.name, car.model, car.sub_model].filter(Boolean).join(" ");
}

// Parse URL search params into typed filters.
export function parseFilters(sp: Record<string, string | string[] | undefined>): CarFilters {
  const str = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s && s.trim() ? s.trim() : undefined;
  };
  const num = (k: string) => {
    const s = str(k);
    const n = s ? Number(s) : NaN;
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  const oneOf = <T extends string>(k: string, values: readonly T[]) => {
    const s = str(k);
    return values.includes(s as T) ? (s as T) : undefined;
  };

  return {
    brand: str("brand"),
    q: str("q"),
    minPrice: num("minPrice"),
    maxPrice: num("maxPrice"),
    minYear: num("minYear"),
    maxYear: num("maxYear"),
    transmission: oneOf("transmission", ["auto", "manual"] as const),
    fuel: oneOf("fuel", ["gasoline", "diesel", "hybrid", "ev", "lpg_cng"] as const),
    body: oneOf("body", ["sedan", "hatchback", "suv", "pickup", "van", "coupe", "other"] as const),
    province: str("province"),
    verified: str("verified") === "1" ? true : undefined,
    clean: str("clean") === "1" ? true : undefined,
    auction: str("auction") === "1" ? true : undefined,
    near: ((n) => (n === "me" || (PROVINCES as readonly string[]).includes(n ?? "") ? n : undefined))(str("near")),
    within: ((n) => (WITHIN_KM as readonly number[]).includes(n ?? 0) ? n : undefined)(num("within")),
    sort: oneOf("sort", ["latest", "price_asc", "price_desc", "mileage_asc", "year_desc", "near"] as const),
    page: num("page"),
  };
}
