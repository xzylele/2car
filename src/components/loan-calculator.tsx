"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/format";
import { monthlyPayment } from "@/lib/loan";

const TERMS = [48, 60, 72, 84];

export function LoanCalculator({
  price: initialPrice,
  editablePrice = false,
}: {
  price: number;
  editablePrice?: boolean;
}) {
  const [price, setPrice] = useState(initialPrice);
  const [downPct, setDownPct] = useState(20);
  const [rate, setRate] = useState(3.5);
  const [months, setMonths] = useState(72);

  const down = Math.round((price * downPct) / 100);
  const financed = price - down;
  const interest = financed * (rate / 100) * (months / 12);
  const monthly = monthlyPayment(price, downPct, rate, months);

  return (
    <div className={editablePrice ? "grid gap-5 lg:grid-cols-[1.2fr_1fr]" : "space-y-4"}>
      <div className="space-y-5 rounded-3xl border border-ln bg-card p-5 sm:p-6">
        {!editablePrice && <h3 className="text-lg font-semibold text-tx">คำนวณค่างวด</h3>}

        {editablePrice && (
          <Slider
            label="ราคารถ"
            value={`${formatNumber(price)} บาท`}
            min={100000}
            max={3000000}
            step={10000}
            current={price}
            onChange={setPrice}
          />
        )}
        <Slider
          label="เงินดาวน์"
          value={`${downPct}% · ${formatNumber(down)} บาท`}
          min={0}
          max={50}
          step={5}
          current={downPct}
          onChange={setDownPct}
        />
        <Slider
          label="ดอกเบี้ยต่อปี"
          value={`${rate.toFixed(2)}%`}
          min={1.5}
          max={8}
          step={0.05}
          current={rate}
          onChange={setRate}
        />

        <div>
          <p className="mb-2 text-sm text-mu">ระยะเวลาผ่อน</p>
          <div className="grid grid-cols-4 gap-2">
            {TERMS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={months === m}
                onClick={() => setMonths(m)}
                className="chip rounded-xl py-2 text-sm font-semibold"
              >
                {m} งวด
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-inv p-6 text-invtx">
        <div>
          <p className="text-sm opacity-75">ผ่อนประมาณเดือนละ</p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums">
            ฿{formatNumber(Math.ceil(monthly))}
          </p>
          <p className="mt-1 text-sm opacity-75">
            {months} งวด ({months / 12} ปี)
          </p>
        </div>
        <dl className="space-y-1.5 border-t border-current/20 pt-4 text-sm">
          <Row label="ยอดจัดไฟแนนซ์" value={financed} />
          <Row label="ดอกเบี้ยรวม" value={interest} />
          <Row label="ยอดผ่อนทั้งหมด" value={financed + interest} />
        </dl>
        <p className="text-xs opacity-70">
          ตัวเลขประมาณการ ยังไม่รวม VAT และประกัน ขึ้นอยู่กับการอนุมัติของไฟแนนซ์
        </p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="opacity-75">{label}</dt>
      <dd className="font-semibold tabular-nums">฿{formatNumber(Math.round(value))}</dd>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  current,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  current: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-mu">{label}</span>
        <span className="font-semibold tabular-nums text-tx">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full"
      />
    </label>
  );
}
