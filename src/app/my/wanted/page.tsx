import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HandIcon } from "@/components/icons";
import { WantedCard } from "@/app/wanted/wanted-card";
import { requireUser } from "@/lib/auth";
import { MAX_OPEN_WANTED, WANTED_SELECT, type WantedAd } from "@/lib/wanted";

export const metadata: Metadata = { title: "ประกาศขอซื้อของฉัน" };

export default function MyWantedPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">ประกาศขอซื้อของฉัน</h1>
          <p className="mt-1 text-mu">บอกรุ่นและงบที่อยากได้ แล้วให้ผู้ขายเสนอรถมาทางแชท เปิดได้พร้อมกัน {MAX_OPEN_WANTED} ประกาศ</p>
        </div>
        <Link href="/wanted/new" className="btn inline-flex items-center gap-2 rounded-full bg-ac px-5 py-2.5 text-sm font-semibold text-on">
          <HandIcon className="size-4" />
          ลงประกาศขอซื้อ
        </Link>
      </div>
      <div className="mt-6">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-sf" />}>
          <MyWantedList />
        </Suspense>
      </div>
    </div>
  );
}

async function MyWantedList() {
  const { supabase, user } = await requireUser("/my/wanted");
  const { data, error } = await supabase
    .from("wanted_ads")
    .select(WANTED_SELECT)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <div className="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        ยังใช้งานไม่ได้: ต้องรันไฟล์ <code>supabase/migrations/0019_wanted.sql</code> ใน Supabase ก่อน
      </div>
    );
  }
  const ads = (data ?? []) as unknown as WantedAd[];
  if (ads.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
        <HandIcon className="mx-auto size-8 text-ac2 dark:text-ac" />
        <p className="mt-3 font-medium text-tx">ยังไม่มีประกาศขอซื้อ</p>
        <p className="mt-1 text-sm text-mu">หารถไม่เจอ? ลงประกาศบอกรุ่นและงบ ให้ผู้ขายหามาให้</p>
        <Link href="/wanted" className="mt-4 inline-block text-sm font-semibold text-ac2 hover:underline dark:text-ac">
          ดูประกาศขอซื้อของคนอื่น →
        </Link>
      </div>
    );
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {ads.map((ad) => (
        <li key={ad.id}>
          <WantedCard ad={ad} showStatus />
        </li>
      ))}
    </ul>
  );
}
