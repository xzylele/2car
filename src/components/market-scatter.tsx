"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatMileage, formatNumber, formatPrice } from "@/lib/format";

export type ScatterPoint = { id: string; year: number; mileage: number; price: number; sold: boolean };
/** The normal price range for the target car's year, at a given mileage. */
export type BandPoint = { km: number; low: number; mid: number; high: number };

const H = 260;
const PAD = { top: 14, right: 14, bottom: 30, left: 52 };

const shortPrice = (n: number) =>
  n >= 1_000_000 ? `฿${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M` : `฿${Math.round(n / 1000)}k`;
const shortKm = (n: number) => (n === 0 ? "0" : `${Math.round(n / 1000)}k`);

/** Round "nice" tick values spanning [min, max]. */
function ticks(min: number, max: number, count: number) {
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(v);
  return out;
}

/**
 * Price vs mileage for the comparable cars, with the car being viewed highlighted and the
 * normal range (for its year) as a band. Every dot is a link; hover or focus shows its details.
 */
export function MarketScatter({
  points,
  band,
  target,
}: {
  points: ScatterPoint[];
  band: BandPoint[];
  target: { price: number; mileage: number; year: number };
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [active, setActive] = useState<string | null>(null);
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const kms = [...points.map((p) => p.mileage), target.mileage, ...band.map((b) => b.km)];
  const prices = [...points.map((p) => p.price), target.price, ...band.flatMap((b) => [b.low, b.high])];
  const xMax = Math.max(...kms) * 1.05 || 10_000;
  const [pMin, pMax] = [Math.min(...prices), Math.max(...prices)];
  const yPad = (pMax - pMin) * 0.12 || pMax * 0.1;
  const yMin = Math.max(0, pMin - yPad);
  const yMax = pMax + yPad;

  const innerW = width - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (km: number) => PAD.left + (km / xMax) * innerW;
  const y = (p: number) => PAD.top + (1 - (p - yMin) / (yMax - yMin)) * innerH;

  const xTicks = ticks(0, xMax, width < 420 ? 3 : 5);
  const yTicks = ticks(yMin, yMax, 5);
  const bandPath =
    band.length > 1
      ? `M${band.map((b) => `${x(b.km)},${y(b.high)}`).join("L")}L${[...band]
          .reverse()
          .map((b) => `${x(b.km)},${y(b.low)}`)
          .join("L")}Z`
      : "";
  const midPath = band.length > 1 ? `M${band.map((b) => `${x(b.km)},${y(b.mid)}`).join("L")}` : "";

  const shown = points.find((p) => p.id === active);
  const tipLeft = shown ? Math.min(Math.max(x(shown.mileage), 90), width - 90) : 0;
  const tipBelow = shown ? y(shown.price) < 80 : false;

  return (
    <div className="mt-4">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mu" aria-label="คำอธิบายกราฟ">
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-card bg-ac ring-1 ring-ac" /> คันนี้
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-tx/60" /> กำลังขาย
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-tx/60" /> ขายแล้ว
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-sm bg-ac/20 ring-1 ring-ac/40" /> ช่วงราคาปกติของรถปี {target.year}
        </li>
      </ul>

      <div ref={box} className="relative mt-2" onPointerLeave={() => setActive(null)}>
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          className="block max-w-full overflow-visible"
          role="img"
          aria-label={`กราฟราคาเทียบเลขไมล์ของรถรุ่นเดียวกัน ${points.length} คัน`}
        >
          {yTicks.map((t) => (
            <g key={`y${t}`}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-ln" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-mu text-[11px] tabular-nums">
                {shortPrice(t)}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={`x${t}`} x={x(t)} y={H - 10} textAnchor="middle" className="fill-mu text-[11px] tabular-nums">
              {shortKm(t)}
            </text>
          ))}

          {bandPath && <path d={bandPath} className="fill-ac/15" />}
          {midPath && <path d={midPath} className="stroke-ac/70" strokeWidth={2} strokeDasharray="4 4" fill="none" />}

          {points.map((p) => (
            <Link
              key={p.id}
              href={`/cars/${p.id}`}
              aria-label={`ปี ${p.year} ${formatMileage(p.mileage)} ${formatPrice(p.price)}${p.sold ? " ขายแล้ว" : ""}`}
              onPointerEnter={() => setActive(p.id)}
              onPointerDown={(e) => setTouch(e.pointerType !== "mouse")}
              onClick={(e) => {
                // On touch screens the first tap shows the details; tapping again opens the car.
                if (touch && active !== p.id) {
                  e.preventDefault();
                  setActive(p.id);
                }
              }}
              onFocus={() => setActive(p.id)}
              onBlur={() => setActive(null)}
              className="outline-none"
            >
              {/* Bigger invisible hit target than the dot. */}
              <circle cx={x(p.mileage)} cy={y(p.price)} r={14} fill="transparent" />
              <circle
                cx={x(p.mileage)}
                cy={y(p.price)}
                r={active === p.id ? 7 : 5}
                strokeWidth={2}
                className={`transition-[r] ${
                  p.sold ? "fill-card stroke-tx/60" : "fill-tx/60 stroke-card"
                } ${active === p.id ? "stroke-ac" : ""}`}
              />
            </Link>
          ))}

          <g>
            <circle cx={x(target.mileage)} cy={y(target.price)} r={9} className="fill-ac stroke-card" strokeWidth={3} />
            <text
              x={x(target.mileage)}
              y={y(target.price) - 15}
              textAnchor="middle"
              className="fill-tx stroke-card text-[11px] font-semibold"
              paintOrder="stroke"
              strokeWidth={4}
            >
              คันนี้
            </text>
          </g>
        </svg>
        <p className="mt-1 text-right text-[11px] text-mu">เลขไมล์ (กม.) →</p>

        {shown && (
          <div
            className="pointer-events-none absolute z-10 w-44 -translate-x-1/2 rounded-2xl border border-ln bg-card px-3 py-2 text-xs shadow-lg"
            style={{
              left: tipLeft,
              top: tipBelow ? y(shown.price) + 14 : y(shown.price) - 14,
              transform: `translate(-50%, ${tipBelow ? "0" : "-100%"})`,
            }}
          >
            <p className="font-semibold text-tx tabular-nums">{formatPrice(shown.price)}</p>
            <p className="text-mu">
              ปี {shown.year} · {formatMileage(shown.mileage)}
            </p>
            <p className="mt-0.5 text-mu">
              {shown.sold ? "ขายแล้ว" : "กำลังขาย"} · {diffText(shown.price - target.price)}
            </p>
            {touch && <p className="mt-1 font-semibold text-ac2 dark:text-ac">แตะอีกครั้งเพื่อดูรถ</p>}
          </div>
        )}
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-mu hover:text-tx">ดูเป็นตาราง</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-2xl border border-ln">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="sticky top-0 bg-sf text-mu">
              <tr>
                <th className="px-3 py-2 font-medium">ปี</th>
                <th className="px-3 py-2 font-medium">เลขไมล์</th>
                <th className="px-3 py-2 font-medium">ราคา</th>
                <th className="px-3 py-2 font-medium">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {[...points]
                .sort((a, b) => a.price - b.price)
                .map((p) => (
                  <tr key={p.id} className="border-t border-ln">
                    <td className="px-3 py-1.5">{p.year}</td>
                    <td className="px-3 py-1.5">{formatNumber(p.mileage)}</td>
                    <td className="px-3 py-1.5">
                      <Link href={`/cars/${p.id}`} className="text-ac2 hover:underline dark:text-ac">
                        {formatPrice(p.price)}
                      </Link>
                    </td>
                    <td className="px-3 py-1.5 text-mu">{p.sold ? "ขายแล้ว" : "กำลังขาย"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function diffText(d: number) {
  if (Math.abs(d) < 1000) return "ราคาพอๆ กับคันนี้";
  return `${d > 0 ? "แพงกว่า" : "ถูกกว่า"}คันนี้ ฿${formatNumber(Math.abs(d))}`;
}
