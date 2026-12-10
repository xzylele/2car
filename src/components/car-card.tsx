import Image from "next/image";
import Link from "next/link";
import { type Car, carTitle, fuelLabel, priceDrop, sortedImages, statusLabel, transmissionLabel } from "@/lib/cars";
import { formatMileage, formatNumber, formatPrice } from "@/lib/format";
import { monthlyPayment } from "@/lib/loan";
import { carImageUrl } from "@/lib/supabase/env";
import { CompareButton } from "./compare-button";
import { FavoriteButton } from "./favorite-button";
import { VerifiedBadge } from "./seller-trust";
import { isClean } from "@/lib/condition";
import { distanceLabel } from "@/lib/geo";
import { CalendarIcon, GaugeIcon, GearIcon, PinIcon } from "./icons";

export function CarCard({ car }: { car: Car }) {
  const cover = sortedImages(car)[0];
  const name = [car.brands?.name, car.model].filter(Boolean).join(" ");
  const monthly = Math.ceil(monthlyPayment(car.price) / 100) * 100;
  const drop = priceDrop(car);
  const snap = {
    id: car.id,
    title: [name, car.sub_model, car.year].filter(Boolean).join(" "),
    image: cover ? carImageUrl(cover.storage_path) : null,
    price: car.price,
    year: car.year,
    mileage: car.mileage,
  };

  return (
    <div
      className={`lift group relative flex flex-col overflow-hidden rounded-3xl border bg-card ${
        car.featured ? "border-ac/70 ring-1 ring-ac/40" : "border-ln"
      }`}
    >
      <div className="absolute right-3 top-3 z-10">
        <FavoriteButton carId={car.id} />
      </div>
      {/* Same box as the photo, so the compare chip sits on its bottom edge */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 aspect-[4/3]">
        <div className="pointer-events-auto absolute bottom-3 right-3">
          <CompareButton car={snap} />
        </div>
      </div>
      <Link href={`/cars/${car.id}`} className="flex h-full flex-col">
        <div className="relative aspect-[4/3] overflow-hidden bg-sf">
          {cover ? (
            <Image
              src={carImageUrl(cover.storage_path)}
              alt={carTitle(car)}
              fill
              sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="car-pic object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-mu">ไม่มีรูป</div>
          )}
          <div className="absolute left-3 top-3 flex flex-wrap gap-1 pr-14">
            {car.featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ac px-2.5 py-0.5 text-xs font-semibold text-on shadow-sm">
                <svg viewBox="0 0 24 24" className="size-3" fill="currentColor" aria-hidden>
                  <path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.8Z" />
                </svg>
                ประกาศเด่น
              </span>
            )}
            {car.auction_ends_at && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm">
                <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10M16 16l6-6M8 8l6-6M9 7l8 8M21 11l-8-8" />
                </svg>
                กำลังประมูล
              </span>
            )}
            {car.market === "good" && (
              <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                ราคาดีกว่าตลาด
              </span>
            )}
            {drop > 0 && (
              <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                ลด ฿{formatNumber(drop)}
              </span>
            )}
            {car.status === "reserved" && (
              <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-[#1a1410]">
                {statusLabel.reserved}
              </span>
            )}
            {car.status === "sold" && (
              <span className="rounded-full bg-inv px-2.5 py-0.5 text-xs font-semibold text-invtx">
                {statusLabel.sold}
              </span>
            )}
            {car.expired && car.status !== "sold" && (
              <span className="rounded-full bg-sf px-2.5 py-0.5 text-xs font-semibold text-mu">หมดอายุ</span>
            )}
            {(car.fuel === "ev" || car.fuel === "hybrid") && (
              <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-semibold text-white">
                {fuelLabel[car.fuel]}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="line-clamp-1 text-lg font-semibold text-tx">{name}</h3>
          <p className="line-clamp-1 text-sm text-mu">{car.sub_model ?? " "}</p>

          <ul className="mt-3 flex flex-wrap gap-1.5 text-xs text-tx">
            <li className="flex items-center gap-1 rounded-full bg-sf px-2.5 py-1">
              <CalendarIcon className="size-3.5 text-ac2" /> {car.year}
            </li>
            <li className="flex items-center gap-1 rounded-full bg-sf px-2.5 py-1">
              <GaugeIcon className="size-3.5 text-ac2" /> {formatMileage(car.mileage)}
            </li>
            <li className="flex items-center gap-1 rounded-full bg-sf px-2.5 py-1">
              <GearIcon className="size-3.5 text-ac2" /> {transmissionLabel[car.transmission].replace("เกียร์", "").trim()}
            </li>
            {isClean(car.condition) && (
              <li
                className="rounded-full bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-800 dark:text-emerald-300"
                title="ผู้ขายยืนยันว่าไม่เคยชนหนักและไม่เคยจมน้ำ"
              >
                ✓ ไม่ชน ไม่จมน้ำ
              </li>
            )}
          </ul>
          <p className="mt-2 flex items-center gap-1 text-xs text-mu">
            <PinIcon className="size-3.5" /> <span className="truncate">{car.province}</span>
            {car.distance_km !== undefined && (
              <span className="shrink-0 font-semibold text-tx">· {distanceLabel(car.distance_km)}</span>
            )}
            {car.trust?.verified_at && (
              <span className="ml-auto shrink-0">
                <VerifiedBadge />
              </span>
            )}
          </p>

          <div className="mt-auto flex items-end justify-between gap-2 border-t border-ln pt-3">
            <div>
              {drop > 0 && (
                <p className="text-xs text-mu line-through">{formatPrice(car.previous_price!)}</p>
              )}
              <p className="font-display text-xl font-bold text-ac2">{formatPrice(car.price)}</p>
              <p className="text-xs text-mu">ผ่อน ~฿{formatNumber(monthly)}/เดือน</p>
            </div>
            <span className="rounded-full bg-inv px-3.5 py-1.5 text-xs font-semibold text-invtx transition-transform group-hover:translate-x-0.5">
              ดูรถ →
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}

export function CarGrid({ cars, emptyHome = false }: { cars: Car[]; emptyHome?: boolean }) {
  if (cars.length === 0 && emptyHome) {
    return (
      <div className="rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
        <p className="font-medium text-tx">ยังไม่มีประกาศขายรถ</p>
        <p className="mt-1 text-sm text-mu">มาเป็นคนแรกที่ลงขายรถบน 2car</p>
        <Link href="/sell" className="mt-4 inline-block text-sm font-medium text-ac2 hover:underline">
          ลงขายรถฟรี
        </Link>
      </div>
    );
  }
  if (cars.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
        <p className="font-medium text-tx">ไม่พบรถที่ตรงกับเงื่อนไข</p>
        <p className="mt-1 text-sm text-mu">ลองลดตัวกรอง หรือขยายช่วงราคาดูนะครับ</p>
        <Link href="/cars" className="mt-4 inline-block text-sm font-medium text-ac2 hover:underline">
          ล้างตัวกรองทั้งหมด
        </Link>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
      {cars.map((car) => (
        <CarCard key={car.id} car={car} />
      ))}
    </div>
  );
}

export function CarGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-3xl border border-ln bg-card">
          <div className="aspect-[4/3] animate-pulse bg-sf" />
          <div className="space-y-2 p-4">
            <div className="h-4 w-3/4 animate-pulse rounded bg-sf" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-sf" />
            <div className="h-6 w-1/2 animate-pulse rounded bg-sf" />
          </div>
        </div>
      ))}
    </div>
  );
}
