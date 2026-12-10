"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import {
  type BodyType,
  type Brand,
  type CarFilters,
  type FuelType,
  bodyTypeLabel,
  fuelLabel,
  transmissionLabel,
} from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import { PROVINCES } from "@/lib/provinces";
import { NearMe } from "./near-me";

const field =
  "w-full rounded-xl border-[1.5px] border-ln bg-card px-3 py-2.5 text-sm text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15";
// Sidebar fields: a touch taller, on the soft surface.
const box =
  "w-full rounded-2xl border-[1.5px] border-ln bg-sf px-3.5 py-2.5 text-sm text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15";

const priceSteps = [100000, 200000, 300000, 500000, 700000, 1000000, 1500000, 2000000, 3000000];
const years = Array.from({ length: 30 }, (_, i) => 2026 - i);

const PRICE_PRESETS = [
  { label: "ไม่เกิน 300k", min: "", max: "300000" },
  { label: "300k–500k", min: "300000", max: "500000" },
  { label: "500k–1M", min: "500000", max: "1000000" },
  { label: "1M ขึ้นไป", min: "1000000", max: "" },
];

// Side views drawn on a 34×18 box; wheels are added by BodyIcon.
const BODY_SHAPES: Record<BodyType, string> = {
  sedan: "M2 13.5V10.5l5-4h12l6 4h6a2 2 0 0 1 2 2v1",
  hatchback: "M2 13.5V10l4-5h15l5 5h4a2 2 0 0 1 2 2v1.5",
  suv: "M2 13.5V7l3-4h18l5 4h3a1.5 1.5 0 0 1 1.5 1.5v5",
  pickup: "M2 13.5V7l3-4h11v5h16v5.5",
  van: "M2 13.5V4.5a1.5 1.5 0 0 1 1.5-1.5h21l6 6v4.5",
  coupe: "M2 13.5V11l6-4.5h10l7 4.5h6a2 2 0 0 1 2 2v.5",
  other: "M2 13.5V10l5-4h20l5 4v3.5",
};

function BodyIcon({ body }: { body: BodyType }) {
  return (
    <svg width="34" height="18" viewBox="0 0 34 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <path d={BODY_SHAPES[body]} />
      <circle cx="9" cy="14.5" r="2.3" />
      <circle cx="25" cy="14.5" r="2.3" />
    </svg>
  );
}

const shortBaht = (n: number) => (n >= 1000000 ? `${n / 1000000}M` : `${n / 1000}k`);

/** The URL for these filters with some keys taken out (for the "remove" chips). */
function hrefWithout(filters: CarFilters, ...omit: (keyof CarFilters)[]) {
  const p = new URLSearchParams();
  const keys: (keyof CarFilters)[] = [
    "brand", "q", "minPrice", "maxPrice", "minYear", "maxYear", "body", "transmission", "fuel",
    "province", "near", "within", "verified", "clean", "auction", "sort",
  ];
  for (const k of keys) {
    if (omit.includes(k)) continue;
    const v = filters[k];
    if (v === undefined || v === "" || v === false) continue;
    // "near" sorting only means something while near is set.
    if (k === "sort" && v === "near" && omit.includes("near")) continue;
    p.set(k, v === true ? "1" : String(v));
  }
  const qs = p.toString();
  return qs ? `/cars?${qs}` : "/cars";
}

function activeChips(filters: CarFilters, brands: Brand[]) {
  const chips: { label: string; href: string }[] = [];
  const add = (label: string, ...keys: (keyof CarFilters)[]) => chips.push({ label, href: hrefWithout(filters, ...keys) });
  if (filters.brand) add(brands.find((b) => b.slug === filters.brand)?.name ?? filters.brand, "brand");
  if (filters.q) add(`"${filters.q}"`, "q");
  if (filters.body) add(bodyTypeLabel[filters.body], "body");
  if (filters.minPrice || filters.maxPrice)
    add(
      filters.minPrice && filters.maxPrice
        ? `฿${shortBaht(filters.minPrice)}–${shortBaht(filters.maxPrice)}`
        : filters.maxPrice
          ? `ไม่เกิน ฿${shortBaht(filters.maxPrice)}`
          : `฿${shortBaht(filters.minPrice!)} ขึ้นไป`,
      "minPrice",
      "maxPrice",
    );
  if (filters.minYear || filters.maxYear)
    add(
      filters.minYear && filters.maxYear ? `ปี ${filters.minYear}–${filters.maxYear}` : filters.minYear ? `ปี ${filters.minYear} ขึ้นไป` : `ปีไม่เกิน ${filters.maxYear}`,
      "minYear",
      "maxYear",
    );
  if (filters.transmission) add(transmissionLabel[filters.transmission], "transmission");
  if (filters.fuel) add(fuelLabel[filters.fuel], "fuel");
  if (filters.near) add(`${filters.near === "me" ? "ใกล้ฉัน" : `รอบๆ ${filters.near}`} ${filters.within ?? 50} กม.`, "near", "within");
  if (filters.province) add(filters.province, "province");
  if (filters.verified) add("ผู้ขายแนะนำ", "verified");
  if (filters.clean) add("ไม่ชน ไม่จมน้ำ", "clean");
  if (filters.auction) add("กำลังประมูล", "auction");
  return chips;
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2.5 border-t border-ln px-4 py-4 sm:px-5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-mu">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

const pill = (on: boolean) =>
  `h-9 rounded-full border-[1.5px] px-3 text-[13px] transition-colors ${
    on ? "border-ac bg-ac/15 font-medium text-ac2 dark:text-ac" : "border-ln bg-sf text-tx hover:border-ac/60"
  }`;

function Switch({ name, checked, label, hint, icon }: { name: string; checked?: boolean; label: string; hint: string; icon: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-ln bg-sf text-ac2 dark:text-ac">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-tx">{label}</span>
        <span className="block text-xs text-mu">{hint}</span>
      </span>
      <input type="checkbox" name={name} value="1" defaultChecked={checked} className="peer sr-only" />
      <span
        aria-hidden
        className="relative h-7 w-12 shrink-0 rounded-full bg-ln transition-colors peer-checked:bg-ac peer-focus-visible:ring-4 peer-focus-visible:ring-ac/30 after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-mu after:transition-transform peer-checked:after:translate-x-5 peer-checked:after:bg-on"
      />
    </label>
  );
}

// Plain GET form: filters live in the URL, so results are shareable and indexable.
export function SearchFilters({
  brands,
  filters = {},
  compact = false,
  nearMissing = false,
}: {
  brands: Brand[];
  filters?: CarFilters;
  compact?: boolean;
  /** near=me without a saved position. */
  nearMissing?: boolean;
}) {
  if (compact) {
    return (
      <form action="/cars" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <select name="brand" defaultValue={filters.brand ?? ""} className={field} aria-label="ยี่ห้อ">
          <option value="">ทุกยี่ห้อ</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>
        <input name="q" defaultValue={filters.q ?? ""} placeholder="รุ่น เช่น Civic, Vios" className={field} aria-label="รุ่น" />
        <select name="maxPrice" defaultValue={filters.maxPrice ?? ""} className={field} aria-label="ราคาไม่เกิน">
          <option value="">ราคาไม่จำกัด</option>
          {priceSteps.map((p) => (
            <option key={p} value={p}>
              ไม่เกิน {formatNumber(p)} บาท
            </option>
          ))}
        </select>
        <select name="province" defaultValue={filters.province ?? ""} className={field} aria-label="จังหวัด">
          <option value="">ทุกจังหวัด</option>
          {PROVINCES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <button type="submit" className="btn rounded-xl bg-ac px-4 py-2.5 text-sm font-semibold text-on">
          ค้นหา
        </button>
      </form>
    );
  }
  return <SidebarFilters brands={brands} filters={filters} nearMissing={nearMissing} />;
}

function SidebarFilters({ brands, filters, nearMissing }: { brands: Brand[]; filters: CarFilters; nearMissing: boolean }) {
  const [body, setBody] = useState<BodyType | "">(filters.body ?? "");
  const [fuel, setFuel] = useState<FuelType | "">(filters.fuel ?? "");
  const [gear, setGear] = useState(filters.transmission ?? "");
  const [minPrice, setMinPrice] = useState(filters.minPrice ? String(filters.minPrice) : "");
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice ? String(filters.maxPrice) : "");
  const chips = activeChips(filters, brands);

  const priceSummary = PRICE_PRESETS.find((p) => p.min === minPrice && p.max === maxPrice)?.label
    ?? (minPrice || maxPrice ? "กำหนดเอง" : "ทุกราคา");

  return (
    <form
      action="/cars"
      onSubmit={(e) => {
        // Leave empty fields out of the URL (?brand=toyota, not ?brand=toyota&q=&body=...).
        const empty = Array.from(e.currentTarget.elements).filter(
          (el): el is HTMLInputElement => "name" in el && !!(el as HTMLInputElement).name && !(el as HTMLInputElement).value,
        );
        for (const el of empty) el.disabled = true;
        setTimeout(() => empty.forEach((el) => (el.disabled = false)));
      }}
    >
      {/* Header + what is on now */}
      <div className="px-4 pb-4 pt-5 sm:px-5">
        <div className="flex items-center gap-2">
          <svg className="size-5 text-ac2 dark:text-ac" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          <h2 className="font-display text-lg font-bold text-tx">ตัวกรอง</h2>
          {chips.length > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ac px-1.5 text-xs font-semibold text-on">
              {chips.length}
            </span>
          )}
          {chips.length > 0 && (
            <Link href="/cars" className="ml-auto py-1 text-xs text-mu underline underline-offset-2 hover:text-tx">
              ล้างทั้งหมด
            </Link>
          )}
        </div>
        {chips.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <li key={c.label}>
                <Link
                  href={c.href}
                  aria-label={`เอาตัวกรอง ${c.label} ออก`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-ac/40 bg-ac/10 pl-3 pr-2 text-xs text-ac2 hover:border-ac dark:text-ac"
                >
                  {c.label}
                  <svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Section title="รถที่อยากได้">
        <select name="brand" defaultValue={filters.brand ?? ""} className={box} aria-label="ยี่ห้อ">
          <option value="">ทุกยี่ห้อ</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>
        <label className={`${box} flex items-center gap-2 focus-within:border-ac focus-within:ring-4 focus-within:ring-ac/15`}>
          <svg className="size-4 shrink-0 text-mu" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            name="q"
            defaultValue={filters.q ?? ""}
            placeholder="รุ่น เช่น Civic, Vios"
            aria-label="รุ่น"
            className="min-w-0 flex-1 bg-transparent text-sm text-tx placeholder:text-mu focus:outline-none"
          />
        </label>
        <p className="pt-1 text-xs text-mu">ประเภทรถ</p>
        <input type="hidden" name="body" value={body} />
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(bodyTypeLabel) as BodyType[])
            .filter((b) => b !== "other")
            .map((b) => {
              const on = body === b;
              return (
                <button
                  key={b}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setBody(on ? "" : b)}
                  className={`flex flex-col items-center gap-1 rounded-xl border-[1.5px] px-1 pb-2 pt-2.5 text-[11.5px] leading-tight transition-colors ${
                    on ? "border-ac bg-ac/15 text-ac2 dark:text-ac" : "border-ln bg-sf text-mu hover:border-ac/60 hover:text-tx"
                  }`}
                >
                  <BodyIcon body={b} />
                  {bodyTypeLabel[b].replace(" / PPV", "")}
                </button>
              );
            })}
        </div>
      </Section>

      <Section title="งบประมาณ" aside={<span className="text-sm font-semibold text-ac2 dark:text-ac">{priceSummary}</span>}>
        <div className="grid grid-cols-2 gap-2">
          <select name="minPrice" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className={box} aria-label="ราคาตั้งแต่">
            <option value="">ราคาต่ำสุด</option>
            {priceSteps.map((p) => (
              <option key={p} value={p}>
                ฿{formatNumber(p)}
              </option>
            ))}
          </select>
          <select name="maxPrice" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className={box} aria-label="ราคาไม่เกิน">
            <option value="">ราคาสูงสุด</option>
            {priceSteps.map((p) => (
              <option key={p} value={p}>
                ฿{formatNumber(p)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((p) => {
            const on = p.min === minPrice && p.max === maxPrice;
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setMinPrice(on ? "" : p.min);
                  setMaxPrice(on ? "" : p.max);
                }}
                className={pill(on)}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <p className="pt-1 text-xs text-mu">ปีรถ</p>
        <div className="flex items-center gap-2">
          <select name="minYear" defaultValue={filters.minYear ?? ""} className={box} aria-label="ปีตั้งแต่">
            <option value="">ตั้งแต่</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <span className="text-mu">–</span>
          <select name="maxYear" defaultValue={filters.maxYear ?? ""} className={box} aria-label="ปีถึง">
            <option value="">ล่าสุด</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </Section>

      <Section title="เครื่องยนต์และเกียร์">
        <input type="hidden" name="transmission" value={gear} />
        <div role="group" aria-label="เกียร์" className="grid grid-cols-3 gap-1 rounded-2xl border border-ln bg-sf p-1">
          {[
            ["", "ทั้งหมด"],
            ["auto", "ออโต้"],
            ["manual", "ธรรมดา"],
          ].map(([v, label]) => {
            const on = gear === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => setGear(v as typeof gear)}
                className={`h-9 rounded-xl text-[13px] transition-colors ${on ? "bg-ac font-semibold text-on" : "text-mu hover:text-tx"}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <input type="hidden" name="fuel" value={fuel} />
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(fuelLabel) as FuelType[]).map((f) => {
            const on = fuel === f;
            return (
              <button key={f} type="button" aria-pressed={on} onClick={() => setFuel(on ? "" : f)} className={pill(on)}>
                {fuelLabel[f]}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="ตำแหน่ง">
        <NearMe near={filters.near} within={filters.within} missing={nearMissing} />
        <select name="province" defaultValue={filters.province ?? ""} className={box} aria-label="จังหวัด">
          <option value="">ทุกจังหวัด</option>
          {PROVINCES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </Section>

      <section className="border-t border-ln px-4 py-2 sm:px-5">
        <Switch
          name="verified"
          checked={filters.verified}
          label="เฉพาะผู้ขายแนะนำ"
          hint="ผู้ขายที่ทีมงานตรวจสอบแล้ว"
          icon={
            <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          }
        />
        <Switch
          name="clean"
          checked={filters.clean}
          label="ไม่ชน ไม่จมน้ำ"
          hint="ยืนยันในรายงานสภาพรถ"
          icon={
            <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" />
            </svg>
          }
        />
        <Switch
          name="auction"
          checked={filters.auction}
          label="กำลังประมูล"
          hint="เสนอราคาแข่งได้ ใกล้ปิดขึ้นก่อน"
          icon={
            <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10M16 16l6-6M8 8l6-6M9 7l8 8M21 11l-8-8" />
            </svg>
          }
        />
      </section>

      <div className="space-y-3 border-t border-ln bg-sf px-4 pb-5 pt-4 sm:px-5">
        <label className="flex items-center gap-3 text-sm text-mu">
          เรียงตาม
          <select
            name="sort"
            defaultValue={filters.sort ?? "latest"}
            className="ml-auto min-w-0 flex-1 rounded-xl border-[1.5px] border-ln bg-card px-2.5 py-2 text-sm font-medium text-tx focus:border-ac focus:outline-none"
          >
            {filters.near && <option value="near">ใกล้ที่สุด</option>}
            <option value="latest">ลงประกาศล่าสุด</option>
            <option value="price_asc">ราคาต่ำ → สูง</option>
            <option value="price_desc">ราคาสูง → ต่ำ</option>
            <option value="year_desc">ปีใหม่ → เก่า</option>
            <option value="mileage_asc">ไมล์น้อย → มาก</option>
          </select>
        </label>
        <button
          type="submit"
          className="btn flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ac font-display text-base font-bold text-on shadow-[0_10px_24px_-10px_var(--ac)]"
        >
          <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          ค้นหารถ
        </button>
      </div>
    </form>
  );
}
