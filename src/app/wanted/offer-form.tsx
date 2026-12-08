"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { formatMileage, formatPrice } from "@/lib/format";
import { type OfferState, offerCar } from "./actions";

export type OfferCar = {
  id: string;
  title: string;
  price: number;
  mileage: number;
  cover: string | null;
  ok: boolean;
  misses: string[];
  offered: boolean;
};

/** Seller picks one of their live cars (and a short note) to offer to the buyer. */
export function OfferForm({ wantedId, cars }: { wantedId: string; cars: OfferCar[] }) {
  const [state, action, pending] = useActionState<OfferState, FormData>(offerCar.bind(null, wantedId), {});
  const usable = cars.filter((c) => c.ok && !c.offered);
  const [pick, setPick] = useState(usable[0]?.id ?? "");

  return (
    <form action={action} className="space-y-3">
      <ul className="space-y-2">
        {cars.map((c) => {
          const disabled = !c.ok || c.offered;
          return (
            <li key={c.id}>
              <label
                className={`flex items-center gap-3 rounded-2xl border-[1.5px] p-2.5 ${
                  pick === c.id ? "border-ac bg-ac/5" : "border-ln"
                } ${disabled ? "opacity-55" : "cursor-pointer hover:border-ac/60"}`}
              >
                <input
                  type="radio"
                  name="car_id"
                  value={c.id}
                  checked={pick === c.id}
                  disabled={disabled}
                  onChange={() => setPick(c.id)}
                  className="accent-[var(--ac)]"
                />
                <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-sf">
                  {c.cover && <Image src={c.cover} alt="" fill sizes="56px" className="object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-tx">{c.title}</span>
                  <span className="block text-xs text-mu">
                    {formatPrice(c.price)} · {formatMileage(c.mileage)}
                  </span>
                  <span className="mt-0.5 block text-xs">
                    {c.offered ? (
                      <span className="text-mu">เสนอไปแล้ว</span>
                    ) : !c.ok ? (
                      <span className="text-mu">ไม่ตรงกับประกาศ (ยี่ห้อ ประเภท หรือราคาเกินงบเกิน 15%)</span>
                    ) : c.misses.length ? (
                      <span className="text-amber-700 dark:text-amber-300">{c.misses.join(" · ")}</span>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-300">✓ ตรงทุกข้อ</span>
                    )}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {usable.length > 0 && (
        <>
          <label className="block text-sm text-mu">
            ข้อความถึงผู้ซื้อ (ไม่บังคับ)
            <textarea
              name="note"
              rows={3}
              maxLength={500}
              placeholder="เช่น รถมือเดียว เข้าศูนย์ตลอด ต่อราคาได้ นัดดูได้ทุกวัน"
              className="mt-1.5 w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 text-sm text-tx focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15"
            />
          </label>
          <button
            type="submit"
            disabled={pending || !pick}
            className="btn w-full rounded-full bg-ac px-5 py-3 text-sm font-semibold text-on disabled:opacity-60"
          >
            {pending ? "กำลังส่ง..." : "เสนอรถคันนี้ แล้วไปที่แชท"}
          </button>
        </>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
