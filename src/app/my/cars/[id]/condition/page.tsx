import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { type Car, carTitle } from "@/lib/cars";
import { cleanCondition } from "@/lib/condition";
import { ConditionForm } from "./condition-form";

export const metadata: Metadata = { title: "ข้อมูลสภาพรถ", robots: { index: false } };

export default function ConditionPage({ params }: PageProps<"/my/cars/[id]/condition">) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/my/cars" className="text-sm text-mu hover:text-ac2">
        ← ประกาศของฉัน
      </Link>
      <h1 className="mt-2 text-2xl font-bold">ข้อมูลสภาพรถ</h1>
      <p className="mt-1 text-mu">
        ตอบตามจริงเท่าที่รู้ ข้อไหนไม่แน่ใจให้เลือก &ldquo;ไม่ระบุ&rdquo; ผู้ซื้อจะเห็นเป็นรายงานสภาพในหน้ารถ
        ประกาศที่ให้ข้อมูลครบมักได้รับการติดต่อมากกว่า
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-3xl bg-sf" />}>
          <Content params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser(`/my/cars/${id}/condition`);
  const { data, error } = await supabase
    .from("cars")
    // "*" so the page opens (empty) before 0017 adds the condition column.
    .select("*, brands(name, slug)")
    .eq("id", id)
    .eq("seller_id", user.id)
    .maybeSingle();
  if (error || !data) notFound();
  const car = data as unknown as Car;
  const ready = "condition" in data;

  return (
    <>
      {!ready && (
        <p className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          ยังบันทึกไม่ได้: ต้องรัน <code>supabase/migrations/0017_car_condition.sql</code> ใน Supabase ก่อน
        </p>
      )}
      <ConditionForm
        carId={car.id}
        userId={user.id}
        title={carTitle(car)}
        initial={cleanCondition(car.condition, `${user.id}/${car.id}/docs/`)}
      />
    </>
  );
}
