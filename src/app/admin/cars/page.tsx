import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { formatNumber, formatPrice } from "@/lib/format";
import { deleteCarAsAdmin, unhideCar } from "../actions";
import {
  ADMIN_CAR_SELECT,
  type AdminCar,
  CarBadges,
  CarThumb,
  Empty,
  FeatureCarForm,
  HideCarForm,
  SellerLink,
  adminCarTitle,
  dateTime,
} from "../parts";
import { ActionButton } from "../ui";

export const metadata: Metadata = { title: "ประกาศทั้งหมด" };

const FILTERS = [
  { value: "all", label: "ทั้งหมด" },
  { value: "visible", label: "แสดงอยู่" },
  { value: "hidden", label: "ซ่อนอยู่" },
];
const LIMIT = 100;

export default function AdminCarsPage({ searchParams }: PageProps<"/admin/cars">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">ประกาศทั้งหมด</h1>
      <p className="mt-1 text-mu">รวมประกาศร่างและประกาศที่ซ่อนอยู่ ซึ่งผู้ใช้ทั่วไปมองไม่เห็น</p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <CarList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CarList({ searchParams }: { searchParams: PageProps<"/admin/cars">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const filter = FILTERS.some((f) => f.value === sp.filter) ? (sp.filter as string) : "all";
  const seller = typeof sp.seller === "string" && /^[0-9a-f-]{36}$/i.test(sp.seller) ? sp.seller : "";
  const { supabase } = await requireAdmin("/admin/cars");

  let query = supabase
    .from("cars")
    .select(ADMIN_CAR_SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (filter === "hidden") query = query.not("hidden_at", "is", null);
  if (filter === "visible") query = query.is("hidden_at", null);
  if (seller) query = query.eq("seller_id", seller);
  // Strip characters that have meaning in PostgREST filter syntax.
  const safe = q.replace(/[,()*%\\]/g, " ").trim();
  if (safe) query = query.or(`model.ilike.%${safe}%,sub_model.ilike.%${safe}%`);

  const { data, count, error } = await query;
  if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
  const cars = (data ?? []) as unknown as AdminCar[];

  const href = (f: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (f !== "all") p.set("filter", f);
    if (seller) p.set("seller", seller);
    const s = p.toString();
    return s ? `/admin/cars?${s}` : "/admin/cars";
  };

  return (
    <>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <Link key={f.value} href={href(f.value)} className={`chip rounded-full px-4 py-1.5 text-sm font-semibold ${f.value === filter ? "on" : ""}`}>
              {f.label}
            </Link>
          ))}
        </div>
        <form action="/admin/cars" className="flex gap-2">
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          {seller && <input type="hidden" name="seller" value={seller} />}
          <input
            name="q"
            defaultValue={q}
            placeholder="ค้นหารุ่น เช่น Civic"
            aria-label="ค้นหารุ่น"
            className="w-56 rounded-full border-[1.5px] border-ln bg-card px-4 py-2 text-sm text-tx focus:border-ac focus:outline-none"
          />
          <button type="submit" className="btn rounded-full bg-ac px-4 py-2 text-sm font-semibold text-on">
            ค้นหา
          </button>
        </form>
      </div>

      <p className="mt-4 text-sm text-mu">
        พบ {formatNumber(count ?? 0)} ประกาศ{(count ?? 0) > LIMIT ? ` (แสดง ${LIMIT} รายการล่าสุด)` : ""}
        {seller && (
          <>
            {" "}
            · กรองเฉพาะผู้ขายคนเดียว{" "}
            <Link href="/admin/cars" className="font-semibold text-ac2 hover:underline">
              ล้างตัวกรอง
            </Link>
          </>
        )}
      </p>

      <ul className="mt-3 space-y-3">
        {cars.length === 0 && <Empty>ไม่พบประกาศ</Empty>}
        {cars.map((car) => (
          <li key={car.id} className="flex flex-col gap-4 rounded-3xl border border-ln bg-card p-4 md:flex-row md:items-center">
            <CarThumb car={car} />
            <div className="min-w-0 flex-1">
              <CarBadges car={car} />
              <Link href={`/cars/${car.id}`} target="_blank" className="mt-1 block truncate font-semibold text-tx hover:text-ac2">
                {adminCarTitle(car)} ↗
              </Link>
              <p className="text-sm text-mu">
                {formatPrice(car.price)} · ผู้ขาย <SellerLink car={car} /> · ลงเมื่อ {dateTime.format(new Date(car.created_at))}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {car.hidden_at ? (
                <form action={unhideCar.bind(null, car.id)}>
                  <ActionButton tone="accent">เลิกซ่อน</ActionButton>
                </form>
              ) : (
                <HideCarForm carId={car.id} />
              )}
              <FeatureCarForm car={car} />
              <form action={deleteCarAsAdmin.bind(null, car.id)}>
                <ActionButton tone="danger" confirmText={`ลบประกาศ "${adminCarTitle(car)}" และรูปทั้งหมดถาวร? ย้อนกลับไม่ได้`}>
                  ลบถาวร
                </ActionButton>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
