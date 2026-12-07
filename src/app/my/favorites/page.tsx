import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertSwitch } from "@/components/alert-switch";
import { CarGrid, CarGridSkeleton } from "@/components/car-card";
import { TagDownIcon } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { type Car, priceDrop } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import { setPriceDropNotify } from "../searches/actions";

export const metadata: Metadata = { title: "รถที่ชอบ" };

export default function FavoritesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold">รถที่ชอบ</h1>
      <p className="mt-1 text-mu">รถที่คุณกดหัวใจไว้ กดหัวใจอีกครั้งเพื่อเอาออก</p>
      <div className="mt-6">
        <Suspense fallback={<CarGridSkeleton count={4} />}>
          <FavoriteCars />
        </Suspense>
      </div>
    </div>
  );
}

async function FavoriteCars() {
  const { supabase, user } = await requireUser("/my/favorites");
  const [{ data, error }, { data: profile }] = await Promise.all([
    supabase
      .from("favorites")
      // "cars(*...)" so previous_price comes through once 0005_saved_searches.sql has run.
      .select(
        "created_at, cars(*, brands(name, slug), car_images(storage_path, sort_order), trust:profiles!cars_seller_id_fkey(verified_at))",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  // undefined until 0010_car_alerts.sql has run.
  const notifyDrops = (profile as { notify_price_drops?: boolean } | null)?.notify_price_drops;

  // A car the seller turned back into a draft is hidden by RLS and comes back as null.
  const cars = ((data ?? []) as unknown as { cars: Car | null }[])
    .map((f) => f.cars)
    .filter((c): c is Car => c !== null);

  if (cars.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ln bg-card p-10 text-center text-mu">
        ยังไม่มีรถที่ชอบ — กดรูปหัวใจบนประกาศที่สนใจเพื่อเก็บไว้ดูทีหลัง
      </div>
    );
  }
  // Price cuts first (biggest first), then the rest in the order they were saved.
  const dropped = cars.filter((c) => priceDrop(c) > 0).sort((a, b) => priceDrop(b) - priceDrop(a));
  const rest = cars.filter((c) => priceDrop(c) === 0);

  return (
    <>
      {notifyDrops !== undefined && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ln bg-card px-4 py-3 text-sm">
          <p className="text-mu">
            เด้งเตือนเมื่อรถที่ชอบลดราคา (ต้องกด &ldquo;เปิดแจ้งเตือน&rdquo; ที่หน้าข้อความในเครื่องนั้นด้วย)
          </p>
          <AlertSwitch
            on={notifyDrops}
            label={notifyDrops ? "แจ้งเตือนราคาลด: เปิด" : "แจ้งเตือนราคาลด: ปิด"}
            onChange={setPriceDropNotify}
            showLabel
          />
        </div>
      )}
      {dropped.length > 0 && (
        <div className="mb-5 flex items-center gap-3 rounded-3xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          <TagDownIcon className="size-5 shrink-0" />
          <p>
            รถที่คุณชอบ <span className="font-semibold">{dropped.length} คัน</span> ลดราคาแล้ว
            {" "}รวมลดไป ฿{formatNumber(dropped.reduce((n, c) => n + priceDrop(c), 0))}
          </p>
        </div>
      )}
      <CarGrid cars={[...dropped, ...rest]} />
    </>
  );
}
