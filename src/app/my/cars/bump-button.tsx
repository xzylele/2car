"use client";

import { useState, useTransition } from "react";
import { bumpCar } from "./actions";

/** "Move to top" for a live listing. `waitLabel` is set (by the server) while the 24-hour cooldown runs. */
export function BumpButton({ carId, waitLabel }: { carId: string; waitLabel: string | null }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (waitLabel) {
    return (
      <span className="rounded-lg px-3 py-1.5 text-sm text-mu" title="ดันประกาศได้วันละ 1 ครั้ง">
        ดันได้อีกครั้งใน {waitLabel}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          start(async () => {
            const res = await bumpCar(carId);
            if (!res.ok)
              setError(
                res.error === "wait" ? "ดันได้วันละครั้ง" : res.error === "expired" ? "ต่ออายุประกาศก่อน" : "ดันประกาศไม่สำเร็จ",
              );
          });
        }}
        className="rounded-lg bg-ac px-3 py-1.5 text-sm font-semibold text-on hover:brightness-105 disabled:opacity-60"
      >
        {pending ? "กำลังดัน..." : "↑ ดันประกาศขึ้นบนสุด"}
      </button>
      {error && (
        <span role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </span>
  );
}
