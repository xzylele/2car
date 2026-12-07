import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { formatNumber, formatPrice } from "@/lib/format";
import { type ReportReason, type ReportStatus, reportReasonLabel, reportStatusLabel } from "@/lib/reports";
import { closeReports, reopenReport } from "./actions";
import {
  ADMIN_CAR_SELECT,
  type AdminCar,
  Badge,
  CarBadges,
  CarThumb,
  Empty,
  HideCarForm,
  SellerLink,
  adminCarTitle,
  dateTime,
} from "./parts";
import { ActionButton } from "./ui";

export const metadata: Metadata = { title: "รายงานประกาศ" };

const STATUSES: ReportStatus[] = ["open", "resolved", "dismissed"];

type Report = {
  id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  admin_note: string | null;
  created_at: string;
  resolved_at: string | null;
  reporter: { display_name: string | null } | null;
  cars: AdminCar | null;
};

export default function AdminReportsPage({ searchParams }: PageProps<"/admin">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">รายงานประกาศ</h1>
      <p className="mt-1 text-mu">ตรวจสอบประกาศที่ผู้ใช้แจ้งเข้ามา แล้วเลือกซ่อนประกาศหรือปิดเรื่อง</p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as ReportStatus) ? (sp.status as ReportStatus) : "open";
  const { supabase } = await requireAdmin("/admin");

  const head = { count: "exact" as const, head: true };
  const [openRes, hiddenRes, bannedRes, activeRes, listRes] = await Promise.all([
    supabase.from("reports").select("id", head).eq("status", "open"),
    supabase.from("cars").select("id", head).not("hidden_at", "is", null),
    supabase.from("profiles").select("id", head).not("banned_at", "is", null),
    supabase.from("cars").select("id", head).in("status", ["active", "reserved"]).is("hidden_at", null),
    supabase
      .from("reports")
      .select(
        `id, reason, details, status, admin_note, created_at, resolved_at, reporter:profiles!reports_reporter_id_fkey(display_name), cars(${ADMIN_CAR_SELECT})`,
      )
      .eq("status", status)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  if (listRes.error) throw new Error(`Supabase ${listRes.error.code}: ${listRes.error.message}`);
  const reports = (listRes.data ?? []) as unknown as Report[];

  // Group by listing so one car with many reports shows up once.
  const groups = new Map<string, { car: AdminCar; reports: Report[] }>();
  for (const r of reports) {
    if (!r.cars) continue;
    const g = groups.get(r.cars.id) ?? { car: r.cars, reports: [] };
    g.reports.push(r);
    groups.set(r.cars.id, g);
  }

  const stats = [
    { label: "รอตรวจสอบ", value: openRes.count ?? 0, href: "/admin", hot: (openRes.count ?? 0) > 0 },
    { label: "ประกาศที่เปิดอยู่", value: activeRes.count ?? 0, href: "/admin/cars" },
    { label: "ประกาศที่ซ่อน", value: hiddenRes.count ?? 0, href: "/admin/cars?filter=hidden" },
    { label: "ผู้ใช้ถูกระงับ", value: bannedRes.count ?? 0, href: "/admin/users?filter=banned" },
  ];

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={`lift rounded-3xl border p-4 ${s.hot ? "border-ac bg-ac text-on" : "border-ln bg-card text-tx"}`}
          >
            <p className={`text-sm ${s.hot ? "" : "text-mu"}`}>{s.label}</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">{formatNumber(s.value)}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 flex gap-2">
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={s === "open" ? "/admin" : `/admin?status=${s}`}
            className={`chip rounded-full px-4 py-1.5 text-sm font-semibold ${s === status ? "on" : ""}`}
          >
            {reportStatusLabel[s]}
          </Link>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {groups.size === 0 && (
          <Empty>{status === "open" ? "ไม่มีรายงานที่รอตรวจสอบ 🎉" : "ยังไม่มีรายการ"}</Empty>
        )}
        {[...groups.values()].map(({ car, reports: rs }) => (
          <article key={car.id} className="rounded-3xl border border-ln bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row">
              <CarThumb car={car} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {rs.length > 1 && <Badge tone="accent">{rs.length} รายงาน</Badge>}
                  <CarBadges car={car} />
                </div>
                <Link href={`/cars/${car.id}`} target="_blank" className="mt-1 block truncate font-semibold text-tx hover:text-ac2">
                  {adminCarTitle(car)} ↗
                </Link>
                <p className="text-sm text-mu">
                  {formatPrice(car.price)} · ผู้ขาย <SellerLink car={car} />
                </p>
              </div>
            </div>

            <ul className="mt-4 space-y-2">
              {rs.map((r) => (
                <li key={r.id} className="rounded-2xl bg-sf px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-tx">{reportReasonLabel[r.reason]}</span>
                    <span className="text-xs text-mu">
                      {r.reporter?.display_name ?? "ผู้ใช้"} · {dateTime.format(new Date(r.created_at))}
                    </span>
                  </div>
                  {r.details && <p className="mt-1 whitespace-pre-line text-mu">{r.details}</p>}
                  {r.status !== "open" && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-mu">
                      <span>
                        {reportStatusLabel[r.status]}
                        {r.admin_note ? ` · ${r.admin_note}` : ""}
                        {r.resolved_at ? ` · ${dateTime.format(new Date(r.resolved_at))}` : ""}
                      </span>
                      <form action={reopenReport.bind(null, r.id)}>
                        <ActionButton>เปิดเรื่องใหม่</ActionButton>
                      </form>
                    </div>
                  )}
                </li>
              ))}
            </ul>

            {status === "open" && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ln pt-4">
                {!car.hidden_at && <HideCarForm carId={car.id} />}
                <form action={closeReports.bind(null, car.id, "resolved")}>
                  <ActionButton>จัดการแล้ว</ActionButton>
                </form>
                <form action={closeReports.bind(null, car.id, "dismissed")}>
                  <ActionButton>ไม่ผิดกฎ ปิดเรื่อง</ActionButton>
                </form>
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
