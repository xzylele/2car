import type { Metadata } from "next";
import { Suspense } from "react";
import { CarGrid, CarGridSkeleton } from "@/components/car-card";
import { requireUser } from "@/lib/auth";
import type { Car } from "@/lib/cars";

export const metadata: Metadata = { title: "รถที่ชอบ" };

export default function FavoritesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold">รถที่ชอบ</h1>
      <p className="mt-1 text-zinc-500">รถที่คุณกดหัวใจไว้ กดหัวใจอีกครั้งเพื่อเอาออก</p>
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
  const { data, error } = await supabase
    .from("favorites")
    .select(
      "created_at, cars(id, model, sub_model, year, price, mileage, transmission, fuel, body_type, color, province, description, status, view_count, created_at, brands(name, slug), car_images(storage_path, sort_order))",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  // A car the seller turned back into a draft is hidden by RLS and comes back as null.
  const cars = ((data ?? []) as unknown as { cars: Car | null }[])
    .map((f) => f.cars)
    .filter((c): c is Car => c !== null);

  if (cars.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-zinc-600">
        ยังไม่มีรถที่ชอบ — กดรูปหัวใจบนประกาศที่สนใจเพื่อเก็บไว้ดูทีหลัง
      </div>
    );
  }
  return <CarGrid cars={cars} />;
}
