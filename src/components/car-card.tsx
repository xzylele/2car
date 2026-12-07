import Image from "next/image";
import Link from "next/link";
import { type Car, carTitle, fuelLabel, sortedImages, statusLabel, transmissionLabel } from "@/lib/cars";
import { formatMileage, formatPrice } from "@/lib/format";
import { carImageUrl } from "@/lib/supabase/env";
import { FavoriteButton } from "./favorite-button";
import { CalendarIcon, GaugeIcon, GearIcon, PinIcon } from "./icons";

export function CarCard({ car }: { car: Car }) {
  const cover = sortedImages(car)[0];
  const name = [car.brands?.name, car.model].filter(Boolean).join(" ");

  return (
    <div className="relative transition hover:-translate-y-0.5">
    <div className="absolute right-2 top-2 z-10">
      <FavoriteButton carId={car.id} />
    </div>
    <Link
      href={`/cars/${car.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:border-zinc-300 hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] bg-zinc-100">
        {cover ? (
          <Image
            src={carImageUrl(cover.storage_path)}
            alt={carTitle(car)}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-zinc-400">ไม่มีรูป</div>
        )}
        <div className="absolute left-2 top-2 flex gap-1">
          {car.status === "reserved" && (
            <span className="rounded-md bg-amber-500 px-2 py-0.5 text-xs font-medium text-white">
              {statusLabel.reserved}
            </span>
          )}
          {car.status === "sold" && (
            <span className="rounded-md bg-zinc-900 px-2 py-0.5 text-xs font-medium text-white">
              {statusLabel.sold}
            </span>
          )}
          {(car.fuel === "ev" || car.fuel === "hybrid") && (
            <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white">
              {fuelLabel[car.fuel]}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-1 font-semibold text-zinc-900">{name}</h3>
        <p className="line-clamp-1 text-sm text-zinc-500">{car.sub_model ?? " "}</p>

        <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-zinc-600">
          <li className="flex items-center gap-1.5">
            <CalendarIcon className="size-3.5 text-zinc-400" /> ปี {car.year}
          </li>
          <li className="flex items-center gap-1.5">
            <GaugeIcon className="size-3.5 text-zinc-400" /> {formatMileage(car.mileage)}
          </li>
          <li className="flex items-center gap-1.5">
            <GearIcon className="size-3.5 text-zinc-400" /> {transmissionLabel[car.transmission].replace("เกียร์", "")}
          </li>
          <li className="flex items-center gap-1.5">
            <PinIcon className="size-3.5 text-zinc-400" /> <span className="truncate">{car.province}</span>
          </li>
        </ul>

        <p className="mt-auto pt-3 text-xl font-bold text-blue-700">{formatPrice(car.price)}</p>
      </div>
    </Link>
    </div>
  );
}

export function CarGrid({ cars, emptyHome = false }: { cars: Car[]; emptyHome?: boolean }) {
  if (cars.length === 0 && emptyHome) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
        <p className="font-medium text-zinc-700">ยังไม่มีประกาศขายรถ</p>
        <p className="mt-1 text-sm text-zinc-500">มาเป็นคนแรกที่ลงขายรถบน 2car</p>
        <Link href="/sell" className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline">
          ลงขายรถฟรี
        </Link>
      </div>
    );
  }
  if (cars.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
        <p className="font-medium text-zinc-700">ไม่พบรถที่ตรงกับเงื่อนไข</p>
        <p className="mt-1 text-sm text-zinc-500">ลองลดตัวกรอง หรือขยายช่วงราคาดูนะครับ</p>
        <Link href="/cars" className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline">
          ล้างตัวกรองทั้งหมด
        </Link>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {cars.map((car) => (
        <CarCard key={car.id} car={car} />
      ))}
    </div>
  );
}

export function CarGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <div className="aspect-[4/3] animate-pulse bg-zinc-100" />
          <div className="space-y-2 p-4">
            <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-100" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-zinc-100" />
            <div className="h-6 w-1/2 animate-pulse rounded bg-zinc-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
