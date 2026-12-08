"use client";

import { useRef, useState } from "react";
import { DEFAULT_WITHIN, LOCATION_COOKIE, WITHIN_KM, roundPoint } from "@/lib/geo";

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

  const [km, setKm] = useState<number>(within ?? DEFAULT_WITHIN);
  const pin = (
    <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </svg>
  );

  return (
    <div ref={ref}>
      {active ? (
        <div className="rounded-2xl border border-ac/40 bg-ac/10 p-3">
          <input type="hidden" name="near" value={mode} />
          <input type="hidden" name="within" value={km} />
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ac text-on">{pin}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-tx">{mode === "me" ? "ใกล้ตำแหน่งของฉัน" : `รอบๆ ${mode}`}</span>
              <span className="block text-xs text-mu">ภายใน {km} กม.</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setMode(null);
                submit();
              }}
              className="py-1 text-xs text-mu hover:text-red-600"
            >
              ยกเลิก
            </button>
          </div>
          <div role="group" aria-label="ระยะทาง (กม.)" className="mt-3 grid grid-cols-5 gap-1">
            {WITHIN_KM.map((n) => {
              const on = km === n;
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  aria-label={`ภายใน ${n} กม.`}
                  onClick={() => {
                    setKm(n);
                    submit();
                  }}
                  className={`h-8 rounded-lg border text-[13px] transition-colors ${
                    on ? "border-ac bg-ac font-semibold text-on" : "border-ln bg-card text-tx hover:border-ac/60"
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={start}
          disabled={busy}
          className="flex w-full items-center gap-2.5 rounded-2xl border-[1.5px] border-dashed border-ac/50 bg-ac/5 p-3 text-left transition-colors hover:border-ac hover:bg-ac/10 disabled:opacity-60"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ac/15 text-ac2 dark:text-ac">{pin}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-tx">{busy ? "กำลังหาตำแหน่ง..." : "หารถใกล้ฉัน"}</span>
            <span className="block text-xs text-mu">เรียงรถจากใกล้ไปไกล</span>
          </span>
        </button>
      )}
      {error && <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
