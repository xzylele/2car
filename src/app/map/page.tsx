import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { isDemoMode } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";
import { CarMap, type ProvinceCount, type ShopPin } from "./car-map";

export const metadata: Metadata = {
  title: "แผนที่รถมือสอง หารถใกล้ฉัน",
  description: "ดูรถมือสองที่กำลังขายบนแผนที่ แยกตามจังหวัด เต็นท์รถใกล้บ้าน และค้นหารถในระยะที่ขับไปดูได้",
  alternates: { canonical: "/map" },
};

export default function MapPage() {
  return (
    <>
      <PageHeader eyebrow="แผนที่" title="หารถใกล้ฉัน">
        ดูว่ามีรถขายที่ไหนบ้าง กดวงกลมเพื่อดูรถในจังหวัดนั้น หรือกด &ldquo;หารถใกล้ฉัน&rdquo; เพื่อดูรถที่ขับไปดูได้สะดวก
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Suspense fallback={<div className="h-[70vh] min-h-[26rem] animate-pulse rounded-3xl bg-sf" />}>
          <MapContent />
        </Suspense>
      </div>
    </>
  );
}

async function MapContent() {
  const { provinces, shops, ready } = await loadMap();
  const sorted = [...provinces].sort((a, b) => b.cars - a.cars);
  const total = provinces.reduce((n, p) => n + p.cars, 0);

  return (
    <>
      {!ready && (
        <p className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          แผนที่ยังไม่ครบ: ต้องรัน <code>supabase/migrations/0018_map.sql</code> ใน Supabase ก่อน
        </p>
      )}
      <CarMap provinces={provinces} shops={shops} />
      <p className="mt-2 text-xs text-mu">
        ตำแหน่งรถเป็นตัวเมืองของจังหวัดที่ลงประกาศ ส่วนเต็นท์รถใช้หมุดที่ร้านปักไว้ ระยะทางเป็นเส้นตรงโดยประมาณ
      </p>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-tx">
          รถที่กำลังขายแยกตามจังหวัด <span className="text-mu">({formatNumber(total)} คัน)</span>
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {sorted.map((p) => (
            <li key={p.province}>
              <Link
                href={`/cars?province=${encodeURIComponent(p.province)}`}
                className="flex items-center justify-between rounded-xl border border-ln bg-card px-3 py-2 text-sm hover:border-ac"
              >
                <span className="truncate text-tx">{p.province}</span>
                <span className="shrink-0 font-semibold tabular-nums text-ac2 dark:text-ac">{formatNumber(p.cars)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {shops.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-tx">เต็นท์รถบนแผนที่</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {shops.map((s) => (
              <li key={s.slug}>
                <Link href={`/shop/${s.slug}`} className="rounded-full border border-ln bg-card px-3.5 py-1.5 text-sm hover:border-ac">
                  🏪 {s.name}
                  {s.province && <span className="text-mu"> · {s.province}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

async function loadMap(): Promise<{ provinces: ProvinceCount[]; shops: ShopPin[]; ready: boolean }> {
  if (isDemoMode) return { provinces: [], shops: [], ready: true };
  const db = createClient(supabaseUrl!, supabaseAnonKey!, { auth: { persistSession: false } });
  const [countRes, shopRes] = await Promise.all([
    db.rpc("live_cars_by_province"),
    db
      .from("profiles")
      .select("shop_slug, display_name, province, shop_lat, shop_lng")
      .not("shop_slug", "is", null)
      .not("shop_lat", "is", null)
      .limit(1000),
  ]);
  const provinces = ((countRes.data ?? []) as { province: string; cars: number }[]).map((r) => ({
    province: r.province,
    cars: Number(r.cars),
  }));
  type ShopRow = { shop_slug: string; display_name: string | null; province: string | null; shop_lat: number; shop_lng: number };
  const shops = ((shopRes.data ?? []) as ShopRow[]).map((r) => ({
    slug: r.shop_slug,
    name: r.display_name ?? r.shop_slug,
    province: r.province,
    lat: r.shop_lat,
    lng: r.shop_lng,
  }));
  return { provinces, shops, ready: !countRes.error && !shopRes.error };
}
