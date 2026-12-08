"use client";

import "leaflet/dist/leaflet.css";
import type { Circle, Map as LeafletMap, Marker } from "leaflet";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { locate } from "@/components/near-me";
import { DEFAULT_WITHIN, PROVINCE_CENTER, WITHIN_KM, distanceKm } from "@/lib/geo";

export type ProvinceCount = { province: string; cars: number };
export type ShopPin = { slug: string; name: string; lat: number; lng: number; province: string | null };

// OpenStreetMap tiles (no key); dark mode inverts them in CSS (.map-tiles in globals.css).
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Province bubbles sized by cars on sale, dealer pins, and "near me" with a radius. */
export function CarMap({ provinces, shops }: { provinces: ProvinceCount[]; shops: ShopPin[] }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const me = useRef<{ marker: Marker; circle: Circle } | null>(null);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [within, setWithin] = useState<number>(DEFAULT_WITHIN);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current || map.current) return;
      const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([13.2, 101], 6);
      map.current = m;
      L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 18, className: "map-tiles" }).addTo(m);

      const max = Math.max(1, ...provinces.map((p) => p.cars));
      for (const p of provinces) {
        const c = PROVINCE_CENTER[p.province];
        if (!c || p.cars === 0) continue;
        const size = Math.round(28 + Math.sqrt(p.cars / max) * 30);
        const icon = L.divIcon({
          className: "",
          html: `<span class="map-bubble" style="width:${size}px;height:${size}px">${p.cars}</span>`,
          iconSize: [size, size],
        });
        const q = encodeURIComponent(p.province);
        L.marker([c.lat, c.lng], { icon, title: `${p.province} ${p.cars} คัน`, riseOnHover: true })
          .addTo(m)
          .bindPopup(
            `<b>${esc(p.province)}</b><br>${p.cars} คันที่กำลังขาย<br>` +
              `<a href="/cars?province=${q}">ดูรถในจังหวัดนี้ →</a><br>` +
              `<a href="/cars?near=${q}&within=50">ดูรถรอบๆ 50 กม. →</a>`,
          );
      }

      for (const s of shops) {
        const icon = L.divIcon({ className: "", html: '<span class="map-shop" aria-hidden="true">🏪</span>', iconSize: [30, 30] });
        L.marker([s.lat, s.lng], { icon, title: s.name })
          .addTo(m)
          .bindPopup(
            `<b>${esc(s.name)}</b>${s.province ? `<br>${esc(s.province)}` : ""}<br><a href="/shop/${encodeURIComponent(s.slug)}">ไปที่หน้าร้าน →</a>`,
          );
      }
    })();

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      me.current = null;
    };
  }, [provinces, shops]);

  // Draw (or move) "me" and the radius.
  useEffect(() => {
    if (!here || !map.current) return;
    let alive = true;
    (async () => {
      const L = (await import("leaflet")).default;
      const m = map.current;
      if (!alive || !m) return;
      const meters = within * 1000;
      if (me.current) {
        me.current.marker.setLatLng(here);
        me.current.circle.setLatLng(here).setRadius(meters);
      } else {
        const icon = L.divIcon({ className: "", html: '<span class="map-me" aria-hidden="true"></span>', iconSize: [18, 18] });
        me.current = {
          marker: L.marker(here, { icon, title: "ตำแหน่งของฉัน", zIndexOffset: 1000 }).addTo(m),
          circle: L.circle(here, { radius: meters, className: "map-radius" }).addTo(m),
        };
      }
      m.flyToBounds(me.current.circle.getBounds(), { padding: [24, 24], duration: 0.8 });
    })();
    return () => {
      alive = false;
    };
  }, [here, within]);

  async function findMe() {
    setBusy(true);
    setError(null);
    const p = await locate();
    setBusy(false);
    if (!p) setError("เปิดตำแหน่งไม่ได้ ลองอนุญาตการเข้าถึงตำแหน่งในเบราว์เซอร์");
    else setHere(p);
  }

  // Rough count inside the radius: provinces whose town is inside it.
  const nearCount = here
    ? provinces.reduce((n, p) => {
        const c = PROVINCE_CENTER[p.province];
        return c && distanceKm(here, c) <= within + 25 ? n + p.cars : n;
      }, 0)
    : 0;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-ln bg-sf">
      <div ref={box} className="h-[70vh] min-h-[26rem] w-full" role="region" aria-label="แผนที่รถมือสองที่กำลังขาย" />
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[500] flex justify-center sm:inset-x-auto sm:right-3 sm:top-3 sm:bottom-auto">
        <div className="pointer-events-auto w-full max-w-sm rounded-2xl border border-ln bg-card/95 p-3 shadow-xl backdrop-blur">
          {here ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-tx">📍 รอบตัวฉัน</span>
                <select
                  value={within}
                  onChange={(e) => setWithin(Number(e.target.value))}
                  className="ml-auto rounded-lg border border-ln bg-card px-2 py-1 text-sm text-tx"
                  aria-label="ระยะทาง"
                >
                  {WITHIN_KM.map((km) => (
                    <option key={km} value={km}>
                      {km} กม.
                    </option>
                  ))}
                </select>
              </div>
              <Link
                href={`/cars?near=me&within=${within}&sort=near`}
                className="btn mt-2 flex justify-center rounded-full bg-ac px-4 py-2 text-sm font-semibold text-on"
              >
                ดูรถใกล้ฉัน{nearCount > 0 ? ` (~${nearCount} คัน)` : ""} →
              </Link>
            </>
          ) : (
            <button
              type="button"
              onClick={findMe}
              disabled={busy}
              className="btn flex w-full justify-center rounded-full bg-ac px-4 py-2 text-sm font-semibold text-on disabled:opacity-60"
            >
              {busy ? "กำลังหาตำแหน่ง..." : "📍 หารถใกล้ฉัน"}
            </button>
          )}
          {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
      </div>
    </div>
  );
}
