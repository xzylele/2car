"use client";

import { useRef, useState } from "react";
import { DEFAULT_WITHIN, LOCATION_COOKIE, WITHIN_KM, roundPoint } from "@/lib/geo";

const field =
  "w-full rounded-xl border-[1.5px] border-ln bg-card px-3 py-2.5 text-sm text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15";

/** Saves the rounded position for 30 days; the server reads it for near=me (never in the URL). */
export function saveLocation(lat: number, lng: number) {
  const p = roundPoint({ lat, lng });
  document.cookie = `${LOCATION_COOKIE}=${p.lat},${p.lng}; path=/; max-age=${30 * 86400}; samesite=lax`;
  return p;
}

/** Asks the browser for the position. Resolves null when refused or unavailable. */
export function locate(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(saveLocation(pos.coords.latitude, pos.coords.longitude)),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 },
    );
  });
}

/**
 * "ใกล้ฉัน" inside the search form: asks for the position once, then searches
 * near=me within N km. `missing`: near=me was asked but no position is saved yet.
 */
export function NearMe({ near, within, missing }: { near?: string; within?: number; missing?: boolean }) {
  // "me", a province (from the map), or off.
  const [mode, setMode] = useState<string | null>(near ?? null);
  const active = mode !== null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(missing ? "ยังไม่รู้ตำแหน่งของคุณ กดปุ่มด้านบนอีกครั้ง" : null);
  const ref = useRef<HTMLDivElement>(null);

  function submit() {
    // Let React render the new hidden input first.
    requestAnimationFrame(() => ref.current?.closest("form")?.requestSubmit());
  }

  async function start() {
    setBusy(true);
    setError(null);
    const p = await locate();
    setBusy(false);
    if (!p) {
      setError("เปิดตำแหน่งไม่ได้ ลองอนุญาตการเข้าถึงตำแหน่งในเบราว์เซอร์ หรือเลือกจังหวัดแทน");
      return;
    }
    setMode("me");
    submit();
  }

  return (
    <div ref={ref} className="rounded-xl border-[1.5px] border-ln bg-card p-2.5">
      {active ? (
        <>
          <input type="hidden" name="near" value={mode} />
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-tx">📍 {mode === "me" ? "ใกล้ตำแหน่งของฉัน" : `รอบๆ ${mode}`}</span>
            <button
              type="button"
              onClick={() => {
                setMode(null);
                submit();
              }}
              className="text-xs text-mu hover:text-red-600"
            >
              ยกเลิก
            </button>
          </div>
          <select
            name="within"
            defaultValue={within ?? DEFAULT_WITHIN}
            onChange={submit}
            className={`${field} mt-2`}
            aria-label="ระยะทาง"
          >
            {WITHIN_KM.map((km) => (
              <option key={km} value={km}>
                ภายใน {km} กม.
              </option>
            ))}
          </select>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={start}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg py-1.5 text-sm font-semibold text-ac2 hover:bg-sf disabled:opacity-60 dark:text-ac"
          >
            {busy ? "กำลังหาตำแหน่ง..." : "📍 หารถใกล้ฉัน"}
          </button>
        </>
      )}
      {error && <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
