import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { type Car, type CarStatus, carTitle, sortedImages, statusLabel } from "@/lib/cars";
import { formatMileage, formatNumber, formatPrice } from "@/lib/format";
import { carImageUrl } from "@/lib/supabase/env";
import { setCarStatus } from "./actions";
import { DeleteCarButton } from "./delete-button";

export const metadata: Metadata = { title: "ประกาศของฉัน" };

const statusStyle: Record<CarStatus, string> = {
  draft: "bg-zinc-100 text-zinc-700",
  active: "bg-emerald-100 text-emerald-800",
  reserved: "bg-amber-100 text-amber-800",
  sold: "bg-zinc-800 text-white",
};

export default function MyCarsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">ประกาศของฉัน</h1>
        <Link href="/sell" className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          + ลงขายรถ
        </Link>
      </div>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-2xl bg-zinc-100" />}>
        <MyCarList />
      </Suspense>
    </div>
  );
}

async function MyCarList() {
  const { supabase, user } = await requireUser("/my/cars");
  const { data, error } = await supabase
    .from("cars")
    .select(
      "id, model, sub_model, year, price, mileage, status, view_count, created_at, brands(name, slug), car_images(storage_path, sort_order)",
    )
    .eq("seller_id", user.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  const cars = (data ?? []) as unknown as Car[];

  if (cars.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
        <p className="font-medium text-zinc-700">คุณยังไม่มีประกาศ</p>
        <Link href="/sell" className="mt-3 inline-block text-sm font-medium text-blue-600 hover:underline">
          ลงขายรถคันแรก
        </Link>
      </div>
    );
  }

  return (
    <ul className="mt-6 space-y-3">
      {cars.map((car) => {
        const cover = sortedImages(car)[0];
        const title = carTitle(car);
        return (
          <li key={car.id} className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row">
            <Link href={`/cars/${car.id}`} className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-zinc-100 sm:w-40">
              {cover && (
                <Image src={carImageUrl(cover.storage_path)} alt={title} fill sizes="160px" className="object-cover" />
              )}
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusStyle[car.status]}`}>
                  {statusLabel[car.status]}
                </span>
                <span className="text-xs text-zinc-400">เข้าชม {formatNumber(car.view_count)} ครั้ง</span>
              </div>
              <Link href={`/cars/${car.id}`} className="mt-1 block truncate font-semibold hover:text-blue-700">
                {title}
              </Link>
              <p className="text-sm text-zinc-500">
                {formatPrice(car.price)} · {formatMileage(car.mileage)}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1">
                {(["active", "reserved", "sold"] as const)
                  .filter((s) => s !== car.status)
                  .map((s) => (
                    <form key={s} action={setCarStatus.bind(null, car.id, s)}>
                      <button type="submit" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50">
                        {s === "active" ? "เปิดขายอีกครั้ง" : `ตั้งเป็น${statusLabel[s]}`}
                      </button>
                    </form>
                  ))}
                <Link href={`/my/cars/${car.id}/edit`} className="rounded-lg px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50">
                  แก้ไข
                </Link>
                <DeleteCarButton carId={car.id} title={title} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
