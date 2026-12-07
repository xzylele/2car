import type { Metadata } from "next";
import { Suspense } from "react";
import { CarForm } from "@/components/car-form";
import { requireUser } from "@/lib/auth";
import { getBrands, isDemoMode } from "@/lib/cars";

export const metadata: Metadata = { title: "ลงขายรถ" };

export default function SellPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">ลงขายรถ</h1>
      <p className="mt-1 text-zinc-500">กรอกข้อมูลให้ครบ ประกาศจะแสดงบนเว็บทันทีหลังกดลงประกาศ</p>
      <div className="mt-6">
        {isDemoMode ? (
          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
            ต้องเชื่อม Supabase ก่อนจึงจะลงขายรถได้
          </p>
        ) : (
          <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-2xl bg-zinc-100" />}>
            <SellForm />
          </Suspense>
        )}
      </div>
    </div>
  );
}

async function SellForm() {
  const { supabase, user } = await requireUser("/sell");
  const [brands, { data: profile }] = await Promise.all([
    getBrands(),
    supabase.from("profiles").select("display_name, phone, line_id").eq("id", user.id).maybeSingle(),
  ]);

  return (
    <CarForm
      userId={user.id}
      brands={brands}
      profile={profile ?? { display_name: null, phone: null, line_id: null }}
    />
  );
}
