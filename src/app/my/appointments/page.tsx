import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { requireUser } from "@/lib/auth";
import { type Appointment, type AppointmentStatus, appointmentStatusLabel, appointmentTime } from "@/lib/chat";

export const metadata: Metadata = { title: "นัดหมายของฉัน", robots: { index: false } };

type Row = Appointment & {
  conversations: { car_id: string | null; car_title: string; buyer_id: string; seller_id: string } | null;
};
type Person = { id: string; display_name: string | null; avatar_path: string | null };

const tone: Partial<Record<AppointmentStatus, string>> = {
  pending: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  confirmed: "bg-emerald-600 text-white",
};

// Rendered per request; the cut-off between upcoming and past is this request's time.
const requestTime = () => Date.now();

export default function AppointmentsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">นัดหมายของฉัน</h1>
      <p className="mt-1 text-mu">นัดดูรถและทดลองขับที่คุยกันในแชท ทั้งฝั่งผู้ซื้อและผู้ขาย</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-sf" />}>
          <AppointmentList />
        </Suspense>
      </div>
    </div>
  );
}

async function AppointmentList() {
  const { supabase, user } = await requireUser("/my/appointments");
  const now = requestTime();
  const since = new Date(now - 30 * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("appointments")
    .select("*, conversations(car_id, car_title, buyer_id, seller_id)")
    // Admins can read every row through RLS: only list the user's own.
    .or(`proposer_id.eq.${user.id},other_id.eq.${user.id}`)
    .gte("starts_at", since)
    .in("status", ["pending", "confirmed"])
    .order("starts_at");

  if (error) {
    return (
      <div className="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        ยังใช้งานไม่ได้: ต้องรันไฟล์ <code>supabase/migrations/0011_offers_appointments.sql</code> ใน Supabase ก่อน
      </div>
    );
  }

  const rows = (data ?? []) as unknown as Row[];
  const otherIds = [...new Set(rows.map((r) => (r.proposer_id === user.id ? r.other_id : r.proposer_id)))];
  const { data: people } = otherIds.length
    ? await supabase.from("profiles").select("id, display_name, avatar_path").in("id", otherIds)
    : { data: [] };
  const byId = new Map(((people ?? []) as Person[]).map((p) => [p.id, p]));

  // Upcoming = not more than 2 hours past the start time.
  const upcoming = rows.filter((r) => new Date(r.starts_at).getTime() > now - 2 * 3600_000);
  const past = rows.filter((r) => !upcoming.includes(r)).reverse();

  if (rows.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
        <p className="font-medium text-tx">ยังไม่มีนัดหมาย</p>
        <p className="mt-1 text-sm text-mu">กด &ldquo;📅 นัดดูรถ&rdquo; ในแชทกับผู้ขายหรือผู้ซื้อเพื่อนัดวันเวลา</p>
        <Link href="/messages" className="btn mt-5 inline-block rounded-full bg-ac px-5 py-2.5 text-sm font-semibold text-on">
          ไปที่ข้อความ
        </Link>
      </div>
    );
  }

  const card = (r: Row, dim = false) => {
    const otherId = r.proposer_id === user.id ? r.other_id : r.proposer_id;
    const other = byId.get(otherId);
    const role = r.conversations?.seller_id === user.id ? "ผู้ซื้อ" : "ผู้ขาย";
    const waitingForMe = r.status === "pending" && r.other_id === user.id;
    return (
      <li key={r.id}>
        <Link
          href={`/messages/${r.conversation_id}`}
          className={`lift flex flex-wrap items-center gap-4 rounded-3xl border border-ln bg-card p-4 ${dim ? "opacity-70" : ""}`}
        >
          <div className="w-28 shrink-0 rounded-2xl bg-sf p-3 text-center">
            <p className="text-xs text-mu">{appointmentTime(r.starts_at).split(" · ")[0]}</p>
            <p className="font-display text-xl font-bold text-tx">{appointmentTime(r.starts_at).split(" · ")[1]?.replace(" น.", "")}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-tx">{r.conversations?.car_title ?? "ประกาศที่ถูกลบ"}</p>
            <p className="truncate text-sm text-mu">📍 {r.place}</p>
            <p className="mt-1 flex items-center gap-2 text-xs text-mu">
              <Avatar path={other?.avatar_path} name={other?.display_name} size={20} />
              {other?.display_name ?? "ไม่ระบุชื่อ"} · {role}
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tone[r.status] ?? "bg-sf text-mu"}`}>
            {waitingForMe ? "รอคุณยืนยัน" : appointmentStatusLabel[r.status]}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <>
      <h2 className="mb-3 font-semibold text-tx">กำลังจะถึง</h2>
      {upcoming.length ? (
        <ul className="space-y-3">{upcoming.map((r) => card(r))}</ul>
      ) : (
        <p className="rounded-3xl border border-dashed border-ln bg-card p-6 text-center text-sm text-mu">ไม่มีนัดที่กำลังจะถึง</p>
      )}
      {past.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 font-semibold text-tx">ผ่านไปแล้ว (30 วัน)</h2>
          <ul className="space-y-3">{past.map((r) => card(r, true))}</ul>
        </>
      )}
    </>
  );
}
