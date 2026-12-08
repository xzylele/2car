import {
  type Brand,
  type CarFilters,
  bodyTypeLabel,
  fuelLabel,
  transmissionLabel,
} from "@/lib/cars";
import { PROVINCES } from "@/lib/provinces";
import { NearMe } from "./near-me";

const field =
  "w-full rounded-xl border-[1.5px] border-ln bg-card px-3 py-2.5 text-sm text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15";

const priceSteps = [100000, 200000, 300000, 500000, 700000, 1000000, 1500000, 2000000, 3000000];
const years = Array.from({ length: 30 }, (_, i) => 2026 - i);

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
  return (
    <form
      action="/cars"
      className={
        compact
          ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
          : "grid grid-cols-1 gap-3"
      }
    >
      <select name="brand" defaultValue={filters.brand ?? ""} className={field} aria-label="ยี่ห้อ">
        <option value="">ทุกยี่ห้อ</option>
        {brands.map((b) => (
          <option key={b.id} value={b.slug}>
            {b.name}
          </option>
        ))}
      </select>

      <input
        name="q"
        defaultValue={filters.q ?? ""}
        placeholder="รุ่น เช่น Civic, Vios"
        className={field}
        aria-label="รุ่น"
      />

      <select name="maxPrice" defaultValue={filters.maxPrice ?? ""} className={field} aria-label="ราคาไม่เกิน">
        <option value="">ราคาไม่จำกัด</option>
        {priceSteps.map((p) => (
          <option key={p} value={p}>
            ไม่เกิน {p.toLocaleString("th-TH")} บาท
          </option>
        ))}
      </select>

      {!compact && (
        <>
          <select name="minPrice" defaultValue={filters.minPrice ?? ""} className={field} aria-label="ราคาตั้งแต่">
            <option value="">ราคาเริ่มต้น</option>
            {priceSteps.map((p) => (
              <option key={p} value={p}>
                ตั้งแต่ {p.toLocaleString("th-TH")} บาท
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select name="minYear" defaultValue={filters.minYear ?? ""} className={field} aria-label="ปีตั้งแต่">
              <option value="">ปีตั้งแต่</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select name="maxYear" defaultValue={filters.maxYear ?? ""} className={field} aria-label="ปีถึง">
              <option value="">ถึงปี</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <select name="body" defaultValue={filters.body ?? ""} className={field} aria-label="ประเภทรถ">
            <option value="">ทุกประเภท</option>
            {Object.entries(bodyTypeLabel).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>

          <select name="transmission" defaultValue={filters.transmission ?? ""} className={field} aria-label="เกียร์">
            <option value="">ทุกระบบเกียร์</option>
            {Object.entries(transmissionLabel).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>

          <select name="fuel" defaultValue={filters.fuel ?? ""} className={field} aria-label="เชื้อเพลิง">
            <option value="">ทุกเชื้อเพลิง</option>
            {Object.entries(fuelLabel).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </>
      )}

      {!compact && <NearMe near={filters.near} within={filters.within} missing={nearMissing} />}

      <select name="province" defaultValue={filters.province ?? ""} className={field} aria-label="จังหวัด">
        <option value="">ทุกจังหวัด</option>
        {PROVINCES.map((p) => (
          <option key={p} value={p}>{p}</option>
        ))}
      </select>

      {!compact && (
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] border-ln bg-card px-3 py-2.5 text-sm text-tx hover:border-ac/60">
          <input
            type="checkbox"
            name="verified"
            value="1"
            defaultChecked={filters.verified}
            className="size-4 accent-ac"
          />
          เฉพาะผู้ขายแนะนำ
        </label>
      )}

      {!compact && (
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] border-ln bg-card px-3 py-2.5 text-sm text-tx hover:border-ac/60">
          <input type="checkbox" name="clean" value="1" defaultChecked={filters.clean} className="size-4 accent-ac" />
          ไม่ชน ไม่จมน้ำ
        </label>
      )}

      {!compact && (
        <select name="sort" defaultValue={filters.sort ?? "latest"} className={field} aria-label="เรียงตาม">
          {filters.near && <option value="near">ใกล้ที่สุด</option>}
          <option value="latest">ลงประกาศล่าสุด</option>
          <option value="price_asc">ราคาต่ำ → สูง</option>
          <option value="price_desc">ราคาสูง → ต่ำ</option>
          <option value="year_desc">ปีใหม่ → เก่า</option>
          <option value="mileage_asc">ไมล์น้อย → มาก</option>
        </select>
      )}

      <button
        type="submit"
        className="btn rounded-xl bg-ac px-4 py-2.5 text-sm font-semibold text-on"
      >
        ค้นหา
      </button>
    </form>
  );
}
