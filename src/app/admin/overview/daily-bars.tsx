"use client";

import { useState } from "react";

export type DayValue = { day: string; value: number };

const dayFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "UTC" });
const fullFmt = new Intl.DateTimeFormat("th-TH", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const num = new Intl.NumberFormat("th-TH");

/** "2026-12-08" (a Bangkok calendar day) → Date at UTC midnight, formatted in UTC so it never shifts. */
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

/**
 * One metric per day as thin bars (single series: no legend, the card title names it).
 * Hover or tap a day for its exact value; the busiest day carries the only direct label.
 */
export function DailyBars({ data, unit }: { data: DayValue[]; unit: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
  const n = data.length;
  const W = 100; // viewBox units per chart width
  const H = 60;
  const slot = W / n;
  const barW = Math.max(slot - 0.8, 0.6); // ~2px surface gap between bars
  const shown = active ?? null;

  return (
    <div className="relative mt-3" onPointerLeave={() => setActive(null)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-24 w-full overflow-visible"
        role="img"
        aria-label={`${unit}รายวัน ${n} วัน สูงสุด ${num.format(data[peak]?.value ?? 0)} เมื่อ ${dayFmt.format(asDate(data[peak]?.day ?? "2000-01-01"))}`}
      >
        <line x1="0" x2={W} y1={H} y2={H} className="stroke-ln" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {data.map((d, i) => {
          const h = d.value === 0 ? 0 : Math.max((d.value / max) * (H - 4), 1.5);
          return (
            <g key={d.day}>
              <rect
                x={i * slot + (slot - barW) / 2}
                y={H - h}
                width={barW}
                height={h}
                rx={0.6}
                className={`transition-opacity ${
                  shown === null || shown === i ? "fill-ac2 dark:fill-ac" : "fill-ac2/35 dark:fill-ac/35"
                }`}
              />
              {/* Full-height hit target, wider than the bar. */}
              <rect
                x={i * slot}
                y={0}
                width={slot}
                height={H}
                fill="transparent"
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
              />
            </g>
          );
        })}
      </svg>

      {/* Direct label on the busiest day only (when nothing is hovered). */}
      {shown === null && data[peak]?.value > 0 && (
        <span
          className="pointer-events-none absolute -top-5 -translate-x-1/2 text-[11px] font-semibold tabular-nums text-tx"
          style={{ left: `${((peak + 0.5) / n) * 100}%` }}
        >
          {num.format(data[peak].value)}
        </span>
      )}

      {shown !== null && data[shown] && (
        <div
          className="pointer-events-none absolute -top-12 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl border border-ln bg-card px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${Math.min(Math.max(((shown + 0.5) / n) * 100, 12), 88)}%` }}
        >
          <span className="font-semibold tabular-nums text-tx">
            {num.format(data[shown].value)} {unit}
          </span>
          <span className="ml-1.5 text-mu">{fullFmt.format(asDate(data[shown].day))}</span>
        </div>
      )}

      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-mu">
        <span>{data[0] && dayFmt.format(asDate(data[0].day))}</span>
        <span>วันนี้</span>
      </div>
    </div>
  );
}
