"use client";

import Link from "next/link";
import { useEffect } from "react";
import { formatMileage, formatPrice } from "@/lib/format";
import { type CarSnap, recentList, rememberViewed } from "@/lib/local-list";

// Drop on a car page to remember it on this device.
export function TrackView({ car }: { car: CarSnap }) {
  useEffect(() => {
    rememberViewed(car);
    // Only re-run when the car changes, not on every render's new object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [car.id]);
  return null;
}

// "รถที่คุณเพิ่งดู" row for the home page; renders nothing until something was viewed.
export function RecentlyViewed() {
  const list = recentList.use();
  if (list.length === 0) return null;

  return (
    <section className="fade-up mx-auto max-w-6xl px-4 pt-14">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 className="text-2xl font-bold text-tx">รถที่คุณเพิ่งดู</h2>
        <button type="button" onClick={recentList.clear} className="text-sm text-mu hover:text-tx">
          ล้างประวัติ
        </button>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {list.map((c) => (
          <li key={c.id} className="w-56 shrink-0 snap-start">
            <Link href={`/cars/${c.id}`} className="lift group block overflow-hidden rounded-3xl border border-ln bg-card">
              <div className="aspect-[16/10] overflow-hidden bg-sf">
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt="" loading="lazy" className="car-pic size-full object-cover" />
                )}
              </div>
              <div className="p-3">
                <p className="line-clamp-1 text-sm font-semibold text-tx">{c.title}</p>
                <p className="text-xs text-mu">{formatMileage(c.mileage)}</p>
                <p className="mt-1 font-display font-bold text-ac2">{formatPrice(c.price)}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
