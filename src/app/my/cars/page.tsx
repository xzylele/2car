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
  draft: "bg-sf text-tx",
  active: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  reserved: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  sold: "bg-inv text-invtx",
};

export default function MyCarsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">ประกาศของฉัน</h1>
        <Link href="/sell" className="rounded-xl bg-ac px-4 py-2 text-sm font-medium text-on hover:brightness-105">
          + ลงขายรถ
        </Link>
      </div>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-2xl bg-sf" />}>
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
      // "*" also returns hidden_at / hidden_reason once the moderation migration is applied.
      "*, brands(name, slug), car_images(storage_path, sort_order)",
    )
    .eq("seller_id", user.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  const cars = (data ?? []) as unknown as (Car & { hidden_at?: string | null; hidden_reason?: string | null })[];

  if (cars.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-ln bg-card p-10 text-center">
        <p className="font-medium text-tx">คุณยังไม่มีประกาศ</p>
        <Link href="/sell" className="mt-3 inline-block text-sm font-medium text-ac2 hover:underline">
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
          <li key={car.id} className="flex flex-col gap-4 rounded-2xl border border-ln bg-card p-4 sm:flex-row">
            <Link href={`/cars/${car.id}`} className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-sf sm:w-40">
              {cover && (
                <Image src={carImageUrl(cover.storage_path)} alt={title} fill sizes="160px" className="object-cover" />
              )}
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusStyle[car.status]}`}>
                  {statusLabel[car.status]}
                </span>
                <span className="text-xs text-mu">เข้าชม {formatNumber(car.view_count)} ครั้ง</span>
              </div>
              <Link href={`/cars/${car.id}`} className="mt-1 block truncate font-semibold hover:text-ac2">
                {title}
              </Link>
              <p className="text-sm text-mu">
                {formatPrice(car.price)} · {formatMileage(car.mileage)}
              </p>
              {car.hidden_at && (
                <p className="mt-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                  ประกาศนี้ถูกซ่อนโดยทีมงาน: {car.hidden_reason ?? "ไม่เป็นไปตามกฎ"} — ผู้ซื้อจะมองไม่เห็นจนกว่าทีมงานจะตรวจสอบอีกครั้ง
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-1">
                {(["active", "reserved", "sold"] as const)
                  .filter((s) => s !== car.status)
                  .map((s) => (
                    <form key={s} action={setCarStatus.bind(null, car.id, s)}>
                      <button type="submit" className="rounded-lg border border-ln px-3 py-1.5 text-sm hover:bg-sf">
                        {s === "active" ? "เปิดขายอีกครั้ง" : `ตั้งเป็น${statusLabel[s]}`}
                      </button>
                    </form>
                  ))}
                <Link href={`/my/cars/${car.id}/edit`} className="rounded-lg px-3 py-1.5 text-sm text-ac2 hover:bg-sf">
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
