import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/format";
import { approveFeaturedRequest, rejectFeaturedRequest } from "../actions";
import { ADMIN_CAR_SELECT, type AdminCar, Badge, CarBadges, CarThumb, Empty, SellerLink, adminCarTitle, dateTime } from "../parts";
import { ActionButton } from "../ui";

export const metadata: Metadata = { title: "ประกาศเด่น" };

const REJECT_REASONS = [
  "รูปรถไม่ชัดหรือไม่ครบ",
  "ข้อมูลรถไม่ครบ",
  "ราคาไม่ตรงกับตลาด",
  "ช่วงนี้ประกาศเด่นเต็มแล้ว",
  "ไม่ผ่านเกณฑ์ประกาศเด่น",
];

type Request = {
  id: string;
  car_id: string;
  days: number;
  note: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reject_reason: string | null;
  created_at: string;
  decided_at: string | null;
  car: AdminCar | null;
};

const statusText = { pending: "รออนุมัติ", approved: "อนุมัติแล้ว", rejected: "ไม่อนุมัติ", cancelled: "ผู้ขายยกเลิก" };

export default function AdminFeaturedPage({ searchParams }: PageProps<"/admin/featured">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">ประกาศเด่น</h1>
      <p className="mt-1 text-mu">
        คำขอจากผู้ขาย อนุมัติแล้วประกาศจะขึ้นก่อนในหน้าค้นหาและหมวด &ldquo;รถแนะนำ&rdquo; หน้าแรก ตามจำนวนวันที่ขอ
      </p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <Requests searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Requests({ searchParams }: { searchParams: PageProps<"/admin/featured">["searchParams"] }) {
  const sp = await searchParams;
  const view = sp.view === "done" ? "done" : "pending";
  const { supabase } = await requireAdmin("/admin/featured");

  let query = supabase
    .from("featured_requests")
    .select(`id, car_id, days, note, status, reject_reason, created_at, decided_at, car:cars(${ADMIN_CAR_SELECT})`)
    .limit(100);
  query =
    view === "pending"
      ? query.eq("status", "pending").order("created_at", { ascending: true })
      : query.neq("status", "pending").order("decided_at", { ascending: false, nullsFirst: false });
  const [{ data, error }, liveRes] = await Promise.all([
    query,
    supabase.from("cars").select("id", { count: "exact", head: true }).is("featured", true),
  ]);

  if (error) {
    return (
      <div className="mt-6 rounded-3xl border border-ac/40 bg-sf p-6 text-sm text-tx">
        ยังเปิดหน้านี้ไม่ได้ — รัน <code className="font-semibold">supabase/migrations/0023_featured_requests.sql</code> ใน
        Supabase SQL Editor ก่อน
      </div>
    );
  }
  const rows = (data ?? []) as unknown as Request[];

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-2" aria-label="สถานะคำขอ">
          {(
            [
              ["pending", "รออนุมัติ"],
              ["done", "ตัดสินแล้ว"],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              href={key === "pending" ? "/admin/featured" : "/admin/featured?view=done"}
              aria-current={key === view ? "page" : undefined}
              className="chip rounded-full px-4 py-1.5 text-sm font-medium aria-[current=page]:border-ac aria-[current=page]:bg-ac aria-[current=page]:text-on"
            >
              {label}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-mu">
          ตอนนี้เป็นประกาศเด่นอยู่ {liveRes.count ?? 0} คัน ·{" "}
          <Link href="/admin/cars" className="font-semibold text-ac2 hover:underline">
            ตั้งเองจากหน้าประกาศทั้งหมด
          </Link>
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="mt-6">
          <Empty>{view === "pending" ? "ไม่มีคำขอรออนุมัติ" : "ยังไม่มีคำขอที่ตัดสินแล้ว"}</Empty>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-4 rounded-3xl border border-ln bg-card p-4 md:flex-row md:items-center">
              {r.car && <CarThumb car={r.car} />}
              <div className="min-w-0 flex-1">
                <span className="flex flex-wrap gap-1.5">
                  <Badge tone="accent">ขอ {r.days} วัน</Badge>
                  {r.status !== "pending" && (
                    <Badge tone={r.status === "rejected" ? "danger" : "muted"}>
                      {statusText[r.status]}
                      {r.reject_reason ? ` · ${r.reject_reason}` : ""}
                    </Badge>
                  )}
                  {r.car && <CarBadges car={r.car} />}
                </span>
                {r.car ? (
                  <>
                    <Link href={`/cars/${r.car.id}`} target="_blank" className="mt-1 block truncate font-semibold text-tx hover:text-ac2">
                      {adminCarTitle(r.car)} ↗
                    </Link>
                    <p className="text-sm text-mu">
                      {formatPrice(r.car.price)} · ผู้ขาย <SellerLink car={r.car} /> · ขอเมื่อ{" "}
                      {dateTime.format(new Date(r.created_at))}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-mu">ประกาศถูกลบไปแล้ว</p>
                )}
                {r.note && <p className="mt-2 rounded-xl bg-sf px-3 py-2 text-sm text-tx">&ldquo;{r.note}&rdquo;</p>}
              </div>
              {r.status === "pending" && (
                <div className="flex flex-wrap items-center gap-2">
                  <form action={approveFeaturedRequest.bind(null, r.id)}>
                    <ActionButton tone="accent">อนุมัติ {r.days} วัน</ActionButton>
                  </form>
                  <form action={rejectFeaturedRequest.bind(null, r.id)} className="flex items-center gap-1.5">
                    <select
                      name="reason"
                      aria-label="เหตุผลที่ไม่อนุมัติ"
                      className="rounded-full border-[1.5px] border-ln bg-card px-3 py-1.5 text-xs text-tx focus:border-ac focus:outline-none"
                    >
                      {REJECT_REASONS.map((reason) => (
                        <option key={reason}>{reason}</option>
                      ))}
                    </select>
                    <ActionButton tone="danger">ไม่อนุมัติ</ActionButton>
                  </form>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
