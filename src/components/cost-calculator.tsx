"use client";

import { useState, useSyncExternalStore } from "react";
import { type BodyType, type FuelType, bodyTypeLabel, fuelLabel } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import {
  type CostCar,
  type CostKey,
  DEFAULT_INPUTS,
  ENERGY_PRICE,
  energyUnit,
  ownershipCost,
} from "@/lib/ownership-cost";

/**
 * Categorical colours, fixed per cost type (never by size). Validated with the dataviz
 * palette checker on both card surfaces; light mode needs the labels, which every part has.
 */
const PART_COLOR: Record<CostKey, string> = {
  depreciation: "bg-[#257de0] dark:bg-[#338ced]",
  interest: "bg-[#f47230] dark:bg-[#e76624]",
  energy: "bg-[#00b894] dark:bg-[#00a888]",
  fixed: "bg-[#f2a600] dark:bg-[#d28e05]",
  maintenance: "bg-[#ee7fac] dark:bg-[#e24d8b]",
};

const YEARS = [3, 5, 7];
/** Used only while rendering on the server; the browser's own year replaces it at once. */
const FALLBACK_YEAR = 2026;
const noop = () => () => {};
const baht = (n: number) => `฿${formatNumber(Math.round(n))}`;

export function CostCalculator({ car: initial, editable = false }: { car: CostCar; editable?: boolean }) {
  const thisYear = useSyncExternalStore(noop, () => new Date().getFullYear(), () => FALLBACK_YEAR);
  const [car, setCar] = useState(initial);
  const [km, setKm] = useState(DEFAULT_INPUTS.kmPerMonth);
  const [years, setYears] = useState(DEFAULT_INPUTS.years);
  const [useLoan, setUseLoan] = useState(DEFAULT_INPUTS.useLoan);
  const [downPct, setDownPct] = useState(DEFAULT_INPUTS.downPct);
  const [ratePct, setRatePct] = useState(DEFAULT_INPUTS.ratePct);
  const [months, setMonths] = useState(DEFAULT_INPUTS.months);
  const [priceOverride, setPriceOverride] = useState<Partial<Record<FuelType, number>>>({});
  const energyPrice = priceOverride[car.fuel] ?? ENERGY_PRICE[car.fuel];

  const r = ownershipCost(car, { kmPerMonth: km, years, useLoan, downPct, ratePct, months, energyPrice }, thisYear);
  const unit = energyUnit(car.fuel);
  const parts = r.parts.filter((p) => p.total > 0);

  return (
    <div className={editable ? "grid gap-5 lg:grid-cols-[1fr_1.15fr]" : ""}>
      <div className={`space-y-5 rounded-3xl border border-ln bg-card p-5 sm:p-6 ${editable ? "" : "rounded-b-none border-b-0"}`}>
        {!editable && (
          <div>
            <h2 className="font-semibold text-tx">ค่าใช้รถจริงต่อเดือน</h2>
            <p className="text-sm text-mu">รวมค่างวด น้ำมัน ประกัน ภาษี ซ่อมบำรุง และมูลค่ารถที่หายไป</p>
          </div>
        )}

        {editable && (
          <>
            <Slider
              label="ราคารถ"
              value={baht(car.price)}
              min={100000}
              max={3000000}
              step={10000}
              current={car.price}
              onChange={(price) => setCar({ ...car, price })}
            />
            <div className="grid grid-cols-3 gap-2">
              <Select
                label="ปีรถ"
                value={String(car.year)}
                options={Array.from({ length: 16 }, (_, i) => String(thisYear - i))}
                onChange={(v) => setCar({ ...car, year: Number(v) })}
              />
              <Select
                label="เชื้อเพลิง"
                value={car.fuel}
                options={Object.keys(fuelLabel)}
                labels={fuelLabel}
                onChange={(v) => setCar({ ...car, fuel: v as FuelType })}
              />
              <Select
                label="ประเภท"
                value={car.body_type}
                options={Object.keys(bodyTypeLabel)}
                labels={bodyTypeLabel}
                onChange={(v) => setCar({ ...car, body_type: v as BodyType })}
              />
            </div>
          </>
        )}

        <Slider
          label="ขับต่อเดือน"
          value={`${formatNumber(km)} กม.`}
          min={300}
          max={6000}
          step={100}
          current={km}
          onChange={setKm}
          hint={`≈ ${formatNumber(Math.round(km / 30))} กม./วัน`}
        />

        <div>
          <p className="mb-2 text-sm text-mu">ใช้รถกี่ปีแล้วขายต่อ</p>
          <div className="grid grid-cols-3 gap-2">
            {YEARS.map((y) => (
              <button
                key={y}
                type="button"
                aria-pressed={years === y}
                onClick={() => setYears(y)}
                className="chip rounded-xl py-2 text-sm font-semibold"
              >
                {y} ปี
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 grid grid-cols-2 gap-2">
            {([true, false] as const).map((loan) => (
              <button
                key={String(loan)}
                type="button"
                aria-pressed={useLoan === loan}
                onClick={() => setUseLoan(loan)}
                className="chip rounded-xl py-2 text-sm font-semibold"
              >
                {loan ? "ผ่อนไฟแนนซ์" : "ซื้อเงินสด"}
              </button>
            ))}
          </div>
          {useLoan && (
            <div className="grid grid-cols-3 gap-2">
              <NumberField label="ดาวน์ %" value={downPct} min={0} max={90} step={5} onChange={setDownPct} />
              <NumberField label="ดอกเบี้ย %" value={ratePct} min={0} max={15} step={0.05} onChange={setRatePct} />
              <Select
                label="งวด"
                value={String(months)}
                options={["48", "60", "72", "84"]}
                onChange={(v) => setMonths(Number(v))}
              />
            </div>
          )}
        </div>

        <NumberField
          label={`ราคา${car.fuel === "ev" ? "ค่าไฟ" : "น้ำมัน"} (บาท/${unit})`}
          value={energyPrice}
          min={0}
          max={100}
          step={0.5}
          onChange={(v) => setPriceOverride({ ...priceOverride, [car.fuel]: v })}
        />
      </div>

      <div className={`rounded-3xl border border-ln bg-card p-5 sm:p-6 ${editable ? "" : "rounded-t-none border-t-0 pt-0 sm:pt-0"}`}>
        <div className={editable ? "" : "border-t border-ln pt-5"}>
          <p className="text-sm text-mu">ต้นทุนจริงเฉลี่ย ({years} ปี)</p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums text-tx">
            {baht(r.perMonth)}
            <span className="text-base font-medium text-mu"> / เดือน</span>
          </p>
          <p className="mt-1 text-sm text-mu">
            ตกกิโลเมตรละ <b className="text-tx tabular-nums">฿{r.perKm.toFixed(2)}</b> · รวม {years} ปี {baht(r.total)}
          </p>
        </div>

        {/* Stacked bar: one segment per cost type, 2px surface gap between them. */}
        <div className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="สัดส่วนต้นทุน (ดูรายการด้านล่าง)">
          {parts.map((p) => (
            <span key={p.key} className={`${PART_COLOR[p.key]} first:rounded-l-full last:rounded-r-full`} style={{ flexGrow: p.total }} />
          ))}
        </div>
        <ul className="mt-3 space-y-1.5 text-sm">
          {parts.map((p) => (
            <li key={p.key} className="flex items-center gap-2">
              <span className={`size-2.5 shrink-0 rounded-full ${PART_COLOR[p.key]}`} aria-hidden />
              <span className="flex-1 text-tx">{p.label}</span>
              <span className="tabular-nums text-mu">{Math.round((p.total / r.total) * 100)}%</span>
              <span className="w-20 text-right font-semibold tabular-nums text-tx">{baht(p.total / (years * 12))}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-5 grid grid-cols-2 gap-2 text-sm">
          <Fact
            label={useLoan ? "จ่ายจริงต่อเดือนช่วงผ่อน" : "จ่ายจริงต่อเดือน"}
            value={baht(r.cashPerMonth)}
            note={useLoan ? `ค่างวด ${baht(r.installment)} + ค่าใช้รถ` : "ค่าใช้รถ ไม่มีค่างวด"}
          />
          <Fact label={useLoan ? "เงินดาวน์" : "จ่ายเงินสด"} value={baht(r.downPayment)} />
          <Fact label={`ขายต่อได้ราวปีที่ ${years}`} value={baht(r.resale)} note="ประมาณจากค่าเสื่อมเฉลี่ย" />
          <Fact
            label={car.fuel === "ev" ? "ไฟที่ใช้ต่อเดือน" : "น้ำมันที่ใช้ต่อเดือน"}
            value={`${formatNumber(Math.round(r.energyUnits))} ${unit}`}
          />
        </dl>

        <details className="mt-4 text-xs text-mu">
          <summary className="cursor-pointer font-semibold hover:text-tx">คิดยังไง?</summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>ต้นทุนจริง = มูลค่ารถที่หายไปตอนขายต่อ + ดอกเบี้ย + ค่าใช้รถทั้งหมด (ไม่นับเงินต้นที่ได้รถกลับมา)</li>
            <li>อัตราสิ้นเปลืองเฉลี่ยตามประเภทรถและเชื้อเพลิง ขับจริงอาจต่างได้ ±20%</li>
            <li>ประกันชั้น 1 สำหรับรถอายุไม่เกิน 10 ปี เกินนั้นคิดชั้น 2+ ภาษีประมาณจากประเภทรถ รวม พ.ร.บ. และค่าโอนราว 1%</li>
            <li>เป็นตัวเลขประมาณการเพื่อเทียบรถ ไม่ใช่ใบเสนอราคา</li>
          </ul>
        </details>
      </div>
    </div>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-sf p-3">
      <dt className="text-xs text-mu">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums text-tx">{value}</dd>
      {note && <dd className="text-[11px] text-mu">{note}</dd>}
    </div>
  );
}

function Slider(props: {
  label: string;
  value: string;
  hint?: string;
  min: number;
  max: number;
  step: number;
  current: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-mu">{props.label}</span>
        <span className="font-semibold tabular-nums text-tx">
          {props.value}
          {props.hint && <span className="ml-1.5 text-xs font-normal text-mu">{props.hint}</span>}
        </span>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.current}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="mt-2 w-full"
      />
    </label>
  );
}

const fieldCls =
  "mt-1 w-full rounded-xl border-[1.5px] border-ln bg-bg px-2.5 py-1.5 text-sm tabular-nums text-tx focus:border-ac focus:outline-none";

function NumberField(props: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-xs text-mu">
      {props.label}
      <input
        type="number"
        inputMode="decimal"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) props.onChange(Math.min(Math.max(v, props.min), props.max));
        }}
        className={fieldCls}
      />
    </label>
  );
}

function Select(props: {
  label: string;
  value: string;
  options: string[];
  labels?: Record<string, string>;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block text-xs text-mu">
      {props.label}
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)} className={fieldCls}>
        {props.options.map((o) => (
          <option key={o} value={o}>
            {props.labels?.[o] ?? o}
          </option>
        ))}
      </select>
    </label>
  );
}
