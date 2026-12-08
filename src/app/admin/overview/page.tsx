import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { formatNumber } from "@/lib/format";
import { DailyBars, type DayValue } from "./daily-bars";

export const metadata: Metadata = { title: "ภาพรวม" };

/** Days shown per chart; the same number of days before them is the comparison period. */
const PERIOD = 30;

type DayRow = {
  day: string;
  new_users: number;
  new_cars: number;
  new_chats: number;
  messages: number;
  reports: number;
  sales: number;
};
type Metric = Exclude<keyof DayRow, "day">;

type Totals = {
  users: number;
  banned: number;
  sellers: number;
  live: number;
  active: number;
  reserved: number;
  sold: number;
  draft: number;
  hidden: number;
  expired: number;
  chats: number;
  sales: number;
  open_reports: number;
  open_chat_reports: number;
  open_contact: number;
  top_brands: { name: string; slug: string; count: number }[];
};

const METRICS: { key: Metric; title: string; unit: string; href?: string }[] = [
  { key: "new_users", title: "ผู้ใช้ใหม่", unit: "คน", href: "/admin/users" },
  { key: "new_cars", title: "ประกาศใหม่", unit: "คัน", href: "/admin/cars" },
  { key: "new_chats", title: "แชทใหม่", unit: "แชท" },
  { key: "messages", title: "ข้อความในแชท", unit: "ข้อความ" },
  { key: "sales", title: "ขายสำเร็จ (ระบุผู้ซื้อ)", unit: "คัน" },
  { key: "reports", title: "รายงานประกาศ + แชท", unit: "เรื่อง", href: "/admin" },
];

export default function AdminOverviewPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">ภาพรวมเว็บ</h1>
      <p className="mt-1 text-mu">{PERIOD} วันล่าสุด เทียบกับ {PERIOD} วันก่อนหน้า (นับตามวันเวลาไทย)</p>
      <Suspense fallback={<div className="mt-6 h-[36rem] animate-pulse rounded-3xl bg-sf" />}>
        <Overview />
      </Suspense>
    </div>
  );
}

async function Overview() {
  const { supabase } = await requireAdmin("/admin/overview");
  const [dailyRes, totalsRes] = await Promise.all([
    supabase.rpc("admin_daily_stats", { p_days: PERIOD * 2 }),
    supabase.rpc("admin_totals"),
  ]);

  if (dailyRes.error || totalsRes.error) {
    const missing = [dailyRes.error, totalsRes.error].some((e) => e?.code === "PGRST202" || e?.message.includes("admin_"));
    return (
      <div className="mt-6 rounded-3xl border border-ac/40 bg-sf p-6 text-sm text-tx">
        {missing ? (
          <>
            ยังเปิดหน้านี้ไม่ได้ — รัน <code className="font-semibold">supabase/migrations/0015_admin_dashboard.sql</code> ใน
            Supabase SQL Editor ก่อน
          </>
        ) : (
          <>โหลดข้อมูลไม่สำเร็จ: {(dailyRes.error ?? totalsRes.error)?.message}</>
        )}
      </div>
    );
  }

  const rows = (dailyRes.data ?? []) as DayRow[];
  const t = totalsRes.data as Totals;
  const recent = rows.slice(-PERIOD);
  const before = rows.slice(0, Math.max(0, rows.length - PERIOD));
  const sum = (list: DayRow[], k: Metric) => list.reduce((n, r) => n + r[k], 0);
  const openWork = t.open_reports + t.open_chat_reports + t.open_contact;

  return (
    <>
      <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="ตัวเลขรวม">
        <Kpi label="ผู้ใช้ทั้งหมด" value={t.users} sub={`ผู้ขาย ${formatNumber(t.sellers)} · ถูกระงับ ${formatNumber(t.banned)}`} />
        <Kpi label="ประกาศที่เปิดขาย" value={t.live} sub={`พร้อมขาย ${formatNumber(t.active)} · ติดจอง ${formatNumber(t.reserved)}`} />
        <Kpi label="แชทที่มีข้อความ" value={t.chats} sub={`ขายสำเร็จผ่านเว็บ ${formatNumber(t.sales)} คัน`} />
        <Link
          href="/admin"
          className={`lift block rounded-2xl border p-4 ${openWork > 0 ? "border-ac bg-ac/10" : "border-ln bg-card"}`}
        >
          <p className="text-xs text-mu">งานค้างรอแอดมิน</p>
          <p className={`mt-1 font-display text-3xl font-bold ${openWork > 0 ? "text-ac2 dark:text-ac" : "text-tx"}`}>
            {formatNumber(openWork)}
          </p>
          <p className="mt-1 text-xs text-mu">
            ประกาศ {formatNumber(t.open_reports)} · แชท {formatNumber(t.open_chat_reports)} · ติดต่อ {formatNumber(t.open_contact)}
          </p>
        </Link>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={`รายวัน ${PERIOD} วัน`}>
        {METRICS.map((m) => {
          const now = sum(recent, m.key);
          const prev = sum(before, m.key);
          const data: DayValue[] = recent.map((r) => ({ day: r.day, value: r[m.key] }));
          return (
            <article key={m.key} className="rounded-3xl border border-ln bg-card p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-sm font-semibold text-tx">
                  {m.href ? (
                    <Link href={m.href} className="hover:text-ac2">
                      {m.title}
                    </Link>
                  ) : (
                    m.title
                  )}
                </h2>
                <Delta now={now} prev={prev} invert={m.key === "reports"} />
              </div>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-tx">
                {formatNumber(now)} <span className="text-sm font-medium text-mu">{m.unit}</span>
              </p>
              <div className="mt-4">
                <DailyBars data={data} unit={m.unit} />
              </div>
            </article>
          );
        })}
      </section>

      <div className="mt-6 grid gap-3 lg:grid-cols-2">
        <section className="rounded-3xl border border-ln bg-card p-5">
          <h2 className="text-sm font-semibold text-tx">สถานะประกาศทั้งหมด</h2>
          <HBars
            rows={[
              { label: "พร้อมขาย", value: t.active },
              { label: "ติดจอง", value: t.reserved },
              { label: "ขายแล้ว", value: t.sold },
              { label: "หมดอายุ", value: t.expired },
              { label: "ถูกซ่อน", value: t.hidden },
              { label: "ฉบับร่าง", value: t.draft },
            ]}
          />
        </section>
        <section className="rounded-3xl border border-ln bg-card p-5">
          <h2 className="text-sm font-semibold text-tx">ยี่ห้อที่เปิดขายมากที่สุด</h2>
          {t.top_brands.length === 0 ? (
            <p className="mt-3 text-sm text-mu">ยังไม่มีประกาศที่เปิดขาย</p>
          ) : (
            <HBars rows={t.top_brands.map((b) => ({ label: b.name, value: b.count, href: `/brands/${b.slug}` }))} />
          )}
        </section>
      </div>

      <details className="mt-6 rounded-3xl border border-ln bg-card p-5 text-sm">
        <summary className="cursor-pointer font-semibold text-tx">ดูเป็นตาราง ({PERIOD} วันล่าสุด)</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left tabular-nums">
            <thead className="text-xs text-mu">
              <tr>
                <th className="py-2 pr-3 font-medium">วันที่</th>
                {METRICS.map((m) => (
                  <th key={m.key} className="py-2 pr-3 text-right font-medium">
                    {m.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...recent].reverse().map((r) => (
                <tr key={r.day} className="border-t border-ln">
                  <td className="py-1.5 pr-3 text-mu">{r.day}</td>
                  {METRICS.map((m) => (
                    <td key={m.key} className="py-1.5 pr-3 text-right text-tx">
                      {formatNumber(r[m.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function Kpi({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="rounded-2xl border border-ln bg-card p-4">
      <p className="text-xs text-mu">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold tabular-nums text-tx">{formatNumber(value)}</p>
      <p className="mt-1 text-xs text-mu">{sub}</p>
    </div>
  );
}

/** Change against the previous period. For reports, fewer is the good direction. */
function Delta({ now, prev, invert = false }: { now: number; prev: number; invert?: boolean }) {
  if (prev === 0 && now === 0) return <span className="text-xs text-mu">—</span>;
  if (prev === 0) return <span className="rounded-full bg-sf px-2 py-0.5 text-xs font-semibold text-tx">ใหม่</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  const up = pct > 0;
  const good = pct === 0 ? null : up !== invert;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
        good === null
          ? "bg-sf text-mu"
          : good
            ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
            : "bg-red-500/10 text-red-700 dark:text-red-300"
      }`}
      title={`${PERIOD} วันก่อนหน้า: ${formatNumber(prev)}`}
    >
      {up ? "▲" : pct < 0 ? "▼" : "■"} {Math.abs(pct)}%
    </span>
  );
}

/** Horizontal bars for one measure across a few categories (single colour, labelled). */
function HBars({ rows }: { rows: { label: string; value: number; href?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="mt-3 space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-2 text-sm">
          <span className="truncate text-tx">
            {r.href ? (
              <Link href={r.href} className="hover:text-ac2">
                {r.label}
              </Link>
            ) : (
              r.label
            )}
          </span>
          <span className="h-2.5 overflow-hidden rounded-full bg-sf">
            <span
              className="block h-full rounded-full bg-ac2 dark:bg-ac"
              style={{ width: `${r.value === 0 ? 0 : Math.max((r.value / max) * 100, 2)}%` }}
            />
          </span>
          <span className="text-right tabular-nums text-mu">{formatNumber(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}
