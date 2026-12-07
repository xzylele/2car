"use client";

import { useState } from "react";
import { type Offer, bangkokDate, bangkokIso } from "@/lib/chat";
import { formatNumber } from "@/lib/format";

const field =
  "w-full rounded-xl border-[1.5px] border-ln bg-bg px-3 py-2 text-sm text-tx focus:border-ac focus:outline-none";

// 08:00 – 20:00 every 30 minutes.
const TIMES = Array.from({ length: 25 }, (_, i) => {
  const m = 8 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="toast-in mb-2 rounded-2xl border border-ln bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-tx">{title}</p>
        <button type="button" onClick={onClose} aria-label="ปิด" className="rounded-full px-2 py-0.5 text-mu hover:bg-sf hover:text-tx">
          ✕
        </button>
      </div>
      {children}
    </div>
  );
}

export function OfferPanel({
  counterOf,
  askingPrice,
  busy,
  onSubmit,
  onClose,
}: {
  counterOf: Offer | null;
  askingPrice: number | null;
  busy: boolean;
  onSubmit: (amount: number) => void;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState("");
  const value = Number(amount);
  const valid = Number.isInteger(value) && value >= 1000 && value % 1000 === 0;
  // Quick picks: a little under the asking price, or between the two offers when countering.
  const base = askingPrice ?? counterOf?.amount ?? null;
  const picks = counterOf
    ? askingPrice && askingPrice > counterOf.amount
      ? [0.25, 0.5, 0.75].map((f) => Math.round((counterOf.amount + (askingPrice - counterOf.amount) * f) / 1000) * 1000)
      : []
    : base
      ? [0.03, 0.05, 0.1].map((f) => Math.round((base * (1 - f)) / 1000) * 1000)
      : [];

  return (
    <Panel title={counterOf ? `เสนอราคากลับ (เขาเสนอ ฿${formatNumber(counterOf.amount)})` : "เสนอราคา"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit(value);
        }}
      >
        {askingPrice != null && <p className="mb-2 text-xs text-mu">ราคาประกาศ ฿{formatNumber(askingPrice)}</p>}
        {picks.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {[...new Set(picks)].map((p) => (
              <button key={p} type="button" onClick={() => setAmount(String(p))} className="chip rounded-full px-3 py-1 text-xs font-medium">
                ฿{formatNumber(p)}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={1000}
            step={1000}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="ราคาที่ต้องการ (บาท)"
            aria-label="ราคาที่เสนอ"
            className={field}
            autoFocus
          />
          <button type="submit" disabled={!valid || busy} className="btn shrink-0 rounded-full bg-ac px-5 text-sm font-semibold text-on disabled:opacity-50">
            {busy ? "กำลังส่ง..." : "ส่งข้อเสนอ"}
          </button>
        </div>
        {amount && !valid && <p className="mt-1 text-xs text-mu">ใส่ราคาเป็นหลักพัน เช่น 350000</p>}
      </form>
    </Panel>
  );
}

export function AppointmentPanel({
  province,
  busy,
  onSubmit,
  onClose,
}: {
  province: string | null;
  busy: boolean;
  onSubmit: (startsAt: string, place: string, note: string) => void;
  onClose: () => void;
}) {
  const [date, setDate] = useState(() => bangkokDate(1));
  const [time, setTime] = useState("10:00");
  const [place, setPlace] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <Panel title="นัดดูรถ / ทดลองขับ" onClose={onClose}>
      <form
        className="grid gap-2 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const iso = bangkokIso(date, time);
          if (new Date(iso).getTime() < Date.now() + 30 * 60_000) return setError("เลือกเวลาล่วงหน้าอย่างน้อย 30 นาที");
          if (!place.trim()) return setError("ใส่สถานที่นัด");
          setError(null);
          onSubmit(iso, place.trim(), note.trim());
        }}
      >
        <label className="text-xs text-mu">
          วันที่
          <input
            type="date"
            required
            value={date}
            min={bangkokDate(0)}
            max={bangkokDate(60)}
            onChange={(e) => setDate(e.target.value)}
            className={`${field} mt-1`}
          />
        </label>
        <label className="text-xs text-mu">
          เวลา
          <select value={time} onChange={(e) => setTime(e.target.value)} className={`${field} mt-1`}>
            {TIMES.map((t) => (
              <option key={t} value={t}>
                {t} น.
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mu sm:col-span-2">
          สถานที่
          <input
            required
            maxLength={200}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder={`เช่น ลานจอดห้างใกล้บ้าน${province ? ` ใน${province}` : ""}`}
            className={`${field} mt-1`}
          />
        </label>
        <label className="text-xs text-mu sm:col-span-2">
          หมายเหตุ (ถ้ามี)
          <input
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="เช่น ขอทดลองขับ / พาช่างไปด้วย"
            className={`${field} mt-1`}
          />
        </label>
        <p className="text-xs text-mu sm:col-span-2">แนะนำให้นัดที่สาธารณะตอนกลางวัน และตรวจเล่มทะเบียนให้ตรงกับตัวรถ</p>
        {error && <p className="text-xs text-red-600 dark:text-red-400 sm:col-span-2">{error}</p>}
        <button type="submit" disabled={busy} className="btn rounded-full bg-ac px-5 py-2 text-sm font-semibold text-on disabled:opacity-50 sm:col-span-2 sm:justify-self-start">
          {busy ? "กำลังส่ง..." : "ส่งคำขอนัด"}
        </button>
      </form>
    </Panel>
  );
}
