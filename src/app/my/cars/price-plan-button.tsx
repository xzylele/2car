"use client";

import { useRef, useState, useTransition } from "react";
import { formatNumber, formatPrice } from "@/lib/format";
import { cancelPricePlan, savePricePlan } from "./actions";

export type PricePlan = { step: number; every_days: number; floor_price: number; next_at: string; drops: number };

const STEPS = [2000, 5000, 10000, 20000];
const PERIODS = [
  { days: 7, label: "ทุกสัปดาห์" },
  { days: 14, label: "ทุก 2 สัปดาห์" },
  { days: 30, label: "ทุกเดือน" },
];
/** Rows shown in the preview before "…". */
const PREVIEW_ROWS = 5;

const round = (n: number, to = 1000) => Math.round(n / to) * to;

/** Price after each cut until the floor: [price, days from now]. */
function schedule(price: number, step: number, every: number, floor: number) {
  const out: { price: number; days: number }[] = [];
  let p = price;
  for (let i = 1; p > floor && i <= 60; i++) {
    p = Math.max(p - step, floor);
    out.push({ price: p, days: i * every });
  }
  return out;
}

function inDays(days: number) {
  if (days % 30 === 0) return `อีก ${days / 30} เดือน`;
  if (days % 7 === 0) return `อีก ${days / 7} สัปดาห์`;
  return `อีก ${days} วัน`;
}

/**
 * "ลดราคาอัตโนมัติ": the seller picks how much, how often and the lowest price. Each cut
 * notifies everyone who saved the car (price-drop alerts). `nextLabel` is the next cut's
 * date, formatted on the server.
 */
export function PricePlanButton({
  carId,
  title,
  price,
  plan,
  nextLabel,
}: {
  carId: string;
  title: string;
  price: number;
  plan: PricePlan | null;
  nextLabel: string | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(plan?.step ?? 5000);
  const [every, setEvery] = useState(plan?.every_days ?? 14);
  const [floor, setFloor] = useState(plan?.floor_price ?? round(price * 0.9));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const steps = schedule(price, step, every, floor);
  const floorOk = floor >= 1000 && floor < price;
  const stepOk = step >= 1000 && step <= 1_000_000;

  function open() {
    setStep(plan?.step ?? 5000);
    setEvery(plan?.every_days ?? 14);
    setFloor(plan?.floor_price && plan.floor_price < price ? plan.floor_price : round(price * 0.9));
    setError(null);
    ref.current?.showModal();
  }

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    start(async () => {
      const res = await action();
      if (res.ok) ref.current?.close();
      else setError(res.error);
    });
  }

  return (
    <>
      {plan ? (
        <button
          type="button"
          onClick={open}
          className="flex items-center gap-1.5 rounded-lg bg-ac/10 px-3 py-1.5 text-sm text-tx hover:bg-ac/15"
          title="แก้ไขแผนลดราคา"
        >
          <span aria-hidden>📉</span>
          ลด {formatNumber(plan.step)} ทุก {plan.every_days} วัน
          {nextLabel && <span className="text-mu">· ครั้งถัดไป {nextLabel}</span>}
        </button>
      ) : (
        <button type="button" onClick={open} className="rounded-lg border border-ln px-3 py-1.5 text-sm hover:bg-sf">
          📉 ลดราคาอัตโนมัติ
        </button>
      )}

      <dialog
        ref={ref}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-3xl border border-ln bg-card p-0 text-tx shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]"
        onClose={() => setError(null)}
      >
        <div className="p-5">
          <h2 className="font-display text-lg font-bold">แผนลดราคาอัตโนมัติ</h2>
          <p className="mt-1 truncate text-sm text-mu">
            {title} · ตอนนี้ {formatPrice(price)}
          </p>
          <p className="mt-3 rounded-2xl bg-sf p-3 text-xs text-mu">
            ระบบจะลดราคาให้เองตามแผน และแจ้งเตือนทุกคนที่บันทึกรถคันนี้ไว้ทุกครั้งที่ราคาลด ผู้ซื้อไม่เห็นแผนนี้
            เห็นแค่ราคาที่ลดลง หยุดเองเมื่อถึงราคาต่ำสุดหรือขายแล้ว
          </p>

          <fieldset className="mt-4">
            <legend className="text-sm font-semibold">ลดครั้งละ</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STEPS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={step === s}
                  onClick={() => setStep(s)}
                  className="rounded-full border-[1.5px] border-ln px-3 py-1 text-sm aria-pressed:border-ac aria-pressed:bg-ac/10 aria-pressed:font-semibold"
                >
                  {formatNumber(s)}
                </button>
              ))}
              <label className="flex items-center gap-1.5 text-sm text-mu">
                หรือ
                <input
                  type="number"
                  inputMode="numeric"
                  min={1000}
                  step={500}
                  value={step}
                  onChange={(e) => setStep(Math.round(Number(e.target.value) || 0))}
                  className="w-28 rounded-xl border border-ln bg-bg px-3 py-1 text-tx"
                  aria-label="ลดครั้งละ (บาท)"
                />
                บาท
              </label>
            </div>
          </fieldset>

          <fieldset className="mt-4">
            <legend className="text-sm font-semibold">บ่อยแค่ไหน</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PERIODS.map((p) => (
                <button
                  key={p.days}
                  type="button"
                  aria-pressed={every === p.days}
                  onClick={() => setEvery(p.days)}
                  className="rounded-full border-[1.5px] border-ln px-3 py-1 text-sm aria-pressed:border-ac aria-pressed:bg-ac/10 aria-pressed:font-semibold"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="mt-4 block">
            <span className="text-sm font-semibold">ราคาต่ำสุดที่รับได้</span>
            <span className="mt-2 flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={1000}
                step={1000}
                value={floor}
                onChange={(e) => setFloor(Math.round(Number(e.target.value) || 0))}
                className="w-40 rounded-xl border border-ln bg-bg px-3 py-2 text-tx"
              />
              <span className="text-sm text-mu">บาท (ไม่ลดต่ำกว่านี้)</span>
            </span>
          </label>

          {stepOk && floorOk ? (
            <div className="mt-4 rounded-2xl border border-ln p-3">
              <p className="text-xs font-semibold text-mu">ราคาจะเป็นแบบนี้</p>
              <ol className="mt-2 space-y-1 text-sm tabular-nums">
                {steps.slice(0, PREVIEW_ROWS).map((s, i) => (
                  <li key={s.days} className="flex justify-between gap-3">
                    <span className="text-mu">
                      ครั้งที่ {i + 1} · {inDays(s.days)}
                    </span>
                    <span className={s.price === floor ? "font-semibold text-ac2 dark:text-ac" : "text-tx"}>
                      {formatPrice(s.price)}
                    </span>
                  </li>
                ))}
                {steps.length > PREVIEW_ROWS && (
                  <li className="flex justify-between gap-3 text-mu">
                    <span>… ครั้งที่ {steps.length} · {inDays(steps.at(-1)!.days)}</span>
                    <span className="font-semibold text-ac2 dark:text-ac">{formatPrice(floor)}</span>
                  </li>
                )}
              </ol>
            </div>
          ) : (
            <p className="mt-4 text-sm text-red-600 dark:text-red-400">
              {stepOk ? "ราคาต่ำสุดต้องน้อยกว่าราคาตอนนี้" : "ลดครั้งละอย่างน้อย 1,000 บาท"}
            </p>
          )}

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            {plan && (
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => cancelPricePlan(carId))}
                className="mr-auto rounded-full px-4 py-2 text-sm text-red-600 hover:bg-red-500/10 dark:text-red-400"
              >
                หยุดแผนนี้
              </button>
            )}
            <button type="button" onClick={() => ref.current?.close()} className="rounded-full px-4 py-2 text-sm text-mu hover:bg-sf hover:text-tx">
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={pending || !stepOk || !floorOk}
              onClick={() => run(() => savePricePlan(carId, step, every, floor))}
              className="btn rounded-full bg-ac px-5 py-2 text-sm font-semibold text-on disabled:opacity-50"
            >
              {pending ? "กำลังบันทึก..." : plan ? "บันทึกแผน" : "เริ่มแผนลดราคา"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
