"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/format";

// Thai hire-purchase loans use a flat interest rate on the financed amount.
export function LoanCalculator({ price }: { price: number }) {
  const [downPct, setDownPct] = useState(20);
  const [rate, setRate] = useState(3.5);
  const [months, setMonths] = useState(72);

  const financed = price * (1 - downPct / 100);
  const interest = financed * (rate / 100) * (months / 12);
  const monthly = (financed + interest) / months;

  const input = "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm";

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 p-4">
      <h3 className="font-semibold text-zinc-900">คำนวณค่างวด</h3>
      <label className="block text-sm text-zinc-600">
        เงินดาวน์ {downPct}% ({formatNumber(Math.round((price * downPct) / 100))} บาท)
        <input
          type="range"
          min={0}
          max={50}
          step={5}
          value={downPct}
          onChange={(e) => setDownPct(Number(e.target.value))}
          className="mt-1 w-full"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm text-zinc-600">
          ดอกเบี้ย (% ต่อปี)
          <input
            type="number"
            min={0}
            step={0.1}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value) || 0)}
            className={input}
          />
        </label>
        <label className="text-sm text-zinc-600">
          ระยะเวลา
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className={input}>
            {[24, 36, 48, 60, 72, 84].map((m) => (
              <option key={m} value={m}>
                {m} งวด
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="rounded-lg bg-blue-50 p-3 text-center">
        <p className="text-sm text-zinc-600">ผ่อนประมาณเดือนละ</p>
        <p className="text-2xl font-bold text-blue-700">{formatNumber(Math.ceil(monthly))} บาท</p>
      </div>
      <p className="text-xs text-zinc-400">ตัวเลขประมาณการ ยังไม่รวม VAT และประกัน ขึ้นอยู่กับการอนุมัติของไฟแนนซ์</p>
    </div>
  );
}
