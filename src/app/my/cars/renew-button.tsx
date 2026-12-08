"use client";

import { useState, useTransition } from "react";
import { renewCar } from "./actions";

/** "Renew for 60 days": shown when a listing has expired or has 7 days or less left. */
export function RenewButton({ carId, expired }: { carId: string; expired: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          start(async () => {
            const res = await renewCar(carId);
            if (!res.ok) setError(res.error);
          });
        }}
        className="rounded-lg bg-ac px-3 py-1.5 text-sm font-semibold text-on hover:brightness-105 disabled:opacity-60"
      >
        {pending ? "กำลังต่ออายุ..." : expired ? "↻ ต่ออายุและแสดงอีกครั้ง" : "↻ ต่ออายุ 60 วัน"}
      </button>
      {error && (
        <span role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </span>
  );
}
