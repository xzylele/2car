"use client";

import { useActionState } from "react";
import { type Brand, bodyTypeLabel, fuelLabel, transmissionLabel } from "@/lib/cars";
import { PROVINCES } from "@/lib/provinces";
import { type WantedState, saveWanted } from "./actions";

const field =
  "mt-1.5 w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 text-sm text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15 aria-[invalid=true]:border-red-500";
const label = "block text-sm font-medium text-tx";

const initialState: WantedState = { message: "", errors: {} };

/** Create or edit a wanted ad. */
export function WantedForm({
  id,
  brands,
  initial,
  thisYear,
}: {
  id: string | null;
  brands: Brand[];
  initial: Record<string, string>;
  thisYear: number;
}) {
  const [state, action, pending] = useActionState(saveWanted.bind(null, id), initialState);
  const v = state.values ?? initial;
  const err = state.errors;
  const years = Array.from({ length: 30 }, (_, i) => thisYear - i);
  // Remount the fields when the action sends values back, so defaults update.
  const k = JSON.stringify(v);

  const errText = (f: keyof WantedState["errors"]) =>
    err[f] ? <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{err[f]}</span> : null;

  return (
    <form action={action} key={k} className="space-y-6">
      <section className="rounded-3xl border border-ln bg-card p-5 sm:p-6">
        <h2 className="font-semibold text-tx">อยากได้รถแบบไหน</h2>
        <p className="mt-1 text-sm text-mu">ใส่อย่างน้อยหนึ่งอย่าง: ยี่ห้อ รุ่น หรือประเภทรถ ยิ่งละเอียด ผู้ขายยิ่งเสนอรถได้ตรง</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={label}>
            ยี่ห้อ
            <select name="brand_id" defaultValue={v.brand_id ?? ""} aria-invalid={!!err.brand_id} className={field}>
              <option value="">ยี่ห้อไหนก็ได้</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            {errText("brand_id")}
          </label>
          <label className={label}>
            รุ่น
            <input name="model" maxLength={60} defaultValue={v.model ?? ""} placeholder="เช่น City, Yaris, D-Max" className={field} />
          </label>
          <label className={label}>
            ประเภทรถ
            <select name="body_type" defaultValue={v.body_type ?? ""} className={field}>
              <option value="">ประเภทไหนก็ได้</option>
              {Object.entries(bodyTypeLabel).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            งบสูงสุด (บาท) *
            <input
              name="max_price"
              required
              inputMode="numeric"
              defaultValue={v.max_price ?? ""}
              placeholder="เช่น 450000"
              aria-invalid={!!err.max_price}
              className={field}
            />
            {errText("max_price")}
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>
              ปีตั้งแต่
              <select name="min_year" defaultValue={v.min_year ?? ""} aria-invalid={!!err.min_year} className={field}>
                <option value="">ไม่กำหนด</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              {errText("min_year")}
            </label>
            <label className={label}>
              ถึงปี
              <select name="max_year" defaultValue={v.max_year ?? ""} aria-invalid={!!err.max_year} className={field}>
                <option value="">ไม่กำหนด</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              {errText("max_year")}
            </label>
          </div>
          <label className={label}>
            เลขไมล์ไม่เกิน (กม.)
            <input
              name="max_mileage"
              inputMode="numeric"
              defaultValue={v.max_mileage ?? ""}
              placeholder="เช่น 100000"
              aria-invalid={!!err.max_mileage}
              className={field}
            />
            {errText("max_mileage")}
          </label>
          <label className={label}>
            เกียร์
            <select name="transmission" defaultValue={v.transmission ?? ""} className={field}>
              <option value="">เกียร์ไหนก็ได้</option>
              {Object.entries(transmissionLabel).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            เชื้อเพลิง
            <select name="fuel" defaultValue={v.fuel ?? ""} className={field}>
              <option value="">แบบไหนก็ได้</option>
              {Object.entries(fuelLabel).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          <label className={`${label} sm:col-span-2`}>
            จังหวัดที่สะดวกไปดูรถ
            <select name="province" defaultValue={v.province ?? ""} className={field}>
              <option value="">ทุกจังหวัด</option>
              {PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className={`${label} sm:col-span-2`}>
            รายละเอียดเพิ่มเติม
            <textarea
              name="note"
              rows={4}
              maxLength={500}
              defaultValue={v.note ?? ""}
              placeholder="เช่น ใช้ขับในเมือง อยากได้สีขาวหรือเทา ไม่เคยชนหนัก มีเงินดาวน์ 100,000 พร้อมซื้อภายในเดือนนี้"
              aria-invalid={!!err.note}
              className={field}
            />
            {errText("note")}
          </label>
        </div>
      </section>

      {!id && (
        <label className="flex items-start gap-3 rounded-3xl border border-ln bg-card p-5 text-sm text-tx">
          <input type="checkbox" name="alert" value="1" defaultChecked={state.values ? v.alert === "1" : true} className="mt-0.5 size-4 accent-[var(--ac)]" />
          <span>
            <span className="font-semibold">แจ้งเตือนฉันเมื่อมีรถใหม่ที่ตรงสเปก</span>
            <span className="mt-0.5 block text-mu">บันทึกเป็นการค้นหาที่บันทึกไว้ และแจ้งเตือนเมื่อมีคนลงขายรถที่ตรงเงื่อนไข</span>
          </span>
        </label>
      )}

      <div className="rounded-2xl bg-sf p-4 text-xs leading-relaxed text-mu">
        ประกาศจะแสดงชื่อและรูปโปรไฟล์ของคุณ แต่ไม่แสดงเบอร์โทร ผู้ขายจะติดต่อผ่านแชทในเว็บเท่านั้น ประกาศเปิดอยู่ 30 วัน และเปิดได้พร้อมกันไม่เกิน 3
        ประกาศ
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn rounded-full bg-ac px-6 py-3 text-sm font-semibold text-on disabled:opacity-60">
          {pending ? "กำลังบันทึก..." : id ? "บันทึกการแก้ไข" : "ลงประกาศขอซื้อ"}
        </button>
        {state.message && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
