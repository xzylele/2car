"use client";

import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, Marker } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { PROVINCE_CENTER, inThailand } from "@/lib/geo";

const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

type Pin = { lat: number; lng: number } | null;
const fixed = (n: number) => Math.round(n * 1e5) / 1e5;

/**
 * Pin the shop on a small map (click or drag), or use the current position. Writes
 * shop_lat / shop_lng hidden inputs for the shop form; empty when there is no pin.
 */
export function ShopPin({ initial, province }: { initial: Pin; province: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const [pin, setPin] = useState<Pin>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current || map.current) return;
      const start = initial ?? (province ? PROVINCE_CENTER[province] : null) ?? { lat: 13.756, lng: 100.502 };
      const m = L.map(box.current).setView([start.lat, start.lng], initial ? 15 : 11);
      map.current = m;
      L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19, className: "map-tiles" }).addTo(m);
      m.on("click", (e) => place(e.latlng.lat, e.latlng.lng));
      if (initial) place(initial.lat, initial.lng);

      function place(lat: number, lng: number) {
        const p = { lat: fixed(lat), lng: fixed(lng) };
        if (!inThailand(p)) return setError("ปักหมุดได้เฉพาะในประเทศไทย");
        setError(null);
        setPin(p);
        if (marker.current) marker.current.setLatLng(p);
        else {
          const icon = L.divIcon({ className: "", html: '<span class="map-shop" aria-hidden="true">🏪</span>', iconSize: [30, 30] });
          marker.current = L.marker(p, { icon, draggable: true, title: "ที่ตั้งร้าน" }).addTo(m);
          marker.current.on("dragend", () => {
            const ll = marker.current!.getLatLng();
            place(ll.lat, ll.lng);
          });
        }
      }
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // The map is created once; later pins come from clicks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function useHere() {
    if (!("geolocation" in navigator)) return setError("เบราว์เซอร์นี้หาตำแหน่งไม่ได้");
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        map.current?.setView(p, 16);
        map.current?.fire("click", { latlng: p });
      },
      () => {
        setBusy(false);
        setError("เปิดตำแหน่งไม่ได้ ลองอนุญาตการเข้าถึงตำแหน่ง หรือแตะบนแผนที่แทน");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function clear() {
    marker.current?.remove();
    marker.current = null;
    setPin(null);
  }

  return (
    <div className="sm:col-span-2">
      <p className="text-sm text-mu">หมุดร้านบนแผนที่ (แตะบนแผนที่หรือลากหมุด)</p>
      <div ref={box} className="mt-1.5 h-64 w-full overflow-hidden rounded-xl border-[1.5px] border-ln bg-sf" />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
        <button type="button" onClick={useHere} disabled={busy} className="font-semibold text-ac2 hover:underline disabled:opacity-60 dark:text-ac">
          {busy ? "กำลังหาตำแหน่ง..." : "📍 ใช้ตำแหน่งปัจจุบัน (ตอนอยู่ที่ร้าน)"}
        </button>
        {pin && (
          <>
            <span className="tabular-nums text-mu">
              {pin.lat}, {pin.lng}
            </span>
            <button type="button" onClick={clear} className="text-mu hover:text-red-600">
              เอาหมุดออก
            </button>
          </>
        )}
        {error && <span className="text-red-600 dark:text-red-400">{error}</span>}
      </div>
      <input type="hidden" name="shop_lat" value={pin?.lat ?? ""} />
      <input type="hidden" name="shop_lng" value={pin?.lng ?? ""} />
      {/* Only a changed pin is saved, so the form keeps working without it. */}
      {(pin?.lat !== initial?.lat || pin?.lng !== initial?.lng) && <input type="hidden" name="shop_pin_changed" value="1" />}
    </div>
  );
}
