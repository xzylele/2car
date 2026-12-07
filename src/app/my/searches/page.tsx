import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertSwitch } from "@/components/alert-switch";
import { BellIcon } from "@/components/icons";
import { NotificationToggle } from "@/components/notification-toggle";
import { requireUser } from "@/lib/auth";
import { listCars } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import { MAX_SAVED_SEARCHES, type SavedSearch, filtersFromQuery } from "@/lib/saved-searches";
import { setSearchNotify } from "./actions";
import { RemoveSearchButton } from "./remove-button";

export const metadata: Metadata = { title: "การค้นหาที่บันทึกไว้" };

export default function SavedSearchesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">การค้นหาที่บันทึกไว้</h1>
      <p className="mt-1 text-mu">
        กด &ldquo;บันทึกการค้นหานี้&rdquo; ในหน้าค้นหารถ แล้วกลับมาดูที่นี่ว่ามีรถใหม่ที่ตรงเงื่อนไขกี่คัน
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-sf" />}>
          <SearchList />
        </Suspense>
      </div>
    </div>
  );
}

const dateFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "2-digit" });

async function SearchList() {
  const { supabase, user } = await requireUser("/my/searches");
  const { data, error } = await supabase
    .from("saved_searches")
    // "*" so notify comes through once 0010_car_alerts.sql has run.
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  // Table missing means 0005_saved_searches.sql has not been run yet.
  if (error) {
    return (
      <div className="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        ยังใช้งานไม่ได้: ต้องรันไฟล์ <code>supabase/migrations/0005_saved_searches.sql</code> ใน Supabase ก่อน
      </div>
    );
  }

  const searches = (data ?? []) as (SavedSearch & { notify?: boolean })[];
  if (searches.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
        <BellIcon className="mx-auto size-8 text-ac2 dark:text-ac" />
        <p className="mt-3 font-medium text-tx">ยังไม่มีการค้นหาที่บันทึกไว้</p>
        <p className="mt-1 text-sm text-mu">เลือกยี่ห้อ งบ หรือจังหวัดในหน้าค้นหา แล้วกดปุ่มกระดิ่ง</p>
        <Link href="/cars" className="btn mt-5 inline-block rounded-full bg-ac px-5 py-2.5 text-sm font-semibold text-on">
          ไปหน้าค้นหารถ
        </Link>
      </div>
    );
  }

  const rows = await Promise.all(
    searches.map(async (s) => {
      const filters = filtersFromQuery(s.query);
      const [all, fresh] = await Promise.all([
        listCars(filters, 1),
        listCars({ ...filters, createdAfter: s.last_seen_at }, 1),
      ]);
      return { ...s, total: all.total, fresh: fresh.total };
    }),
  );
  const totalNew = rows.reduce((n, r) => n + r.fresh, 0);

  const alertsReady = searches.some((s) => s.notify !== undefined);

  return (
    <>
      {alertsReady && (
        <div className="mb-4">
          <NotificationToggle />
        </div>
      )}
      <p className="mb-3 text-sm text-mu">
        {formatNumber(rows.length)} / {MAX_SAVED_SEARCHES} รายการ
        {totalNew > 0 && <> · มีรถใหม่รวม <span className="font-semibold text-tx">{formatNumber(totalNew)} คัน</span></>}
      </p>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li
            key={r.id}
            className="lift flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl border border-ln bg-card p-4 sm:flex-nowrap"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ac/15 text-ac2 dark:text-ac">
              <BellIcon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <Link href={`/cars?${r.query}`} className="font-semibold text-tx hover:text-ac2 dark:hover:text-ac">
                {r.name}
              </Link>
              <p className="mt-0.5 text-xs text-mu">
                พบ {formatNumber(r.total)} คัน · บันทึกเมื่อ {dateFmt.format(new Date(r.created_at))}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {r.fresh > 0 && (
                <span className="rounded-full bg-ac px-2.5 py-1 text-xs font-semibold text-on">
                  ใหม่ {formatNumber(r.fresh)}
                </span>
              )}
              <Link
                href={`/cars?${r.query}`}
                className="rounded-full bg-inv px-4 py-2 text-sm font-semibold text-invtx"
              >
                ดูรถ →
              </Link>
              {r.notify !== undefined && (
                <AlertSwitch
                  on={r.notify}
                  label={r.notify ? "แจ้งเตือนรถใหม่: เปิด" : "แจ้งเตือนรถใหม่: ปิด"}
                  onChange={setSearchNotify.bind(null, r.id)}
                />
              )}
              <RemoveSearchButton id={r.id} name={r.name} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
