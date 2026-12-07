import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { type ChatReportReason, type Message, chatReportReasonLabel, clockTime, dayLabel } from "@/lib/chat";
import { type ReportStatus, reportStatusLabel } from "@/lib/reports";
import { banUser, closeChatReport, reopenChatReport } from "../actions";
import { Badge, Empty, dateTime } from "../parts";
import { ActionButton } from "../ui";

export const metadata: Metadata = { title: "รายงานแชท" };

const STATUSES: ReportStatus[] = ["open", "resolved", "dismissed"];
const TRANSCRIPT = 40;

type Person = { id: string; display_name: string | null; banned_at: string | null; role: string };

type ChatReport = {
  id: string;
  conversation_id: string;
  reason: ChatReportReason;
  details: string | null;
  status: ReportStatus;
  created_at: string;
  resolved_at: string | null;
  reporter: Person | null;
  reported: Person | null;
  conversations: { car_id: string | null; car_title: string; buyer_id: string; seller_id: string } | null;
};

export default function AdminChatReportsPage({ searchParams }: PageProps<"/admin/chats">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">รายงานแชท</h1>
      <p className="mt-1 text-mu">อ่านแชทที่ผู้ใช้แจ้งเข้ามา แล้วเลือกระงับบัญชีหรือปิดเรื่อง</p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/admin/chats">["searchParams"] }) {
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as ReportStatus) ? (sp.status as ReportStatus) : "open";
  const { supabase } = await requireAdmin("/admin/chats");

  const person = "id, display_name, banned_at, role";
  const { data, error } = await supabase
    .from("chat_reports")
    .select(
      `id, conversation_id, reason, details, status, created_at, resolved_at,
       reporter:profiles!chat_reports_reporter_id_fkey(${person}),
       reported:profiles!chat_reports_reported_id_fkey(${person}),
       conversations(car_id, car_title, buyer_id, seller_id)`,
    )
    .eq("status", status)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return (
      <div className="mt-6 rounded-3xl border border-ac/40 bg-sf p-6 text-sm text-tx">
        ยังเปิดรายงานแชทไม่ได้ — รัน <code className="font-semibold">supabase/migrations/0009_chat_reports_push.sql</code>{" "}
        ใน Supabase SQL Editor ก่อน
      </div>
    );
  }
  const reports = (data ?? []) as unknown as ChatReport[];

  // Last messages of each reported chat (admins can read every chat through RLS).
  const chatIds = [...new Set(reports.map((r) => r.conversation_id))];
  const transcripts = new Map<string, Message[]>(
    await Promise.all(
      chatIds.map(async (id) => {
        const { data: msgs } = await supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", id)
          .order("id", { ascending: false })
          .limit(TRANSCRIPT);
        return [id, ((msgs ?? []) as Message[]).reverse()] as const;
      }),
    ),
  );

  return (
    <>
      <div className="mt-6 flex gap-2">
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={s === "open" ? "/admin/chats" : `/admin/chats?status=${s}`}
            className={`chip rounded-full px-4 py-1.5 text-sm font-semibold ${s === status ? "on" : ""}`}
          >
            {reportStatusLabel[s]}
          </Link>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {reports.length === 0 && <Empty>{status === "open" ? "ไม่มีรายงานแชทที่รอตรวจสอบ 🎉" : "ยังไม่มีรายการ"}</Empty>}
        {reports.map((r) => {
          const c = r.conversations;
          const messages = transcripts.get(r.conversation_id) ?? [];
          const roleOf = (id: string | undefined) => (!c || !id ? "" : id === c.seller_id ? "ผู้ขาย" : "ผู้ซื้อ");
          const reported = r.reported;
          return (
            <article key={r.id} className="rounded-3xl border border-ln bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{chatReportReasonLabel[r.reason]}</Badge>
                {reported?.banned_at && <Badge tone="danger">ถูกระงับแล้ว</Badge>}
                <span className="ml-auto text-xs text-mu">{dateTime.format(new Date(r.created_at))}</span>
              </div>

              <p className="mt-2 text-sm text-tx">
                <PersonLink p={r.reporter} /> <span className="text-mu">({roleOf(r.reporter?.id)})</span> รายงาน{" "}
                <PersonLink p={reported} /> <span className="text-mu">({roleOf(reported?.id)})</span>
              </p>
              <p className="text-sm text-mu">
                แชทเรื่อง{" "}
                {c?.car_id ? (
                  <Link href={`/cars/${c.car_id}`} target="_blank" className="hover:text-ac2">
                    {c.car_title} ↗
                  </Link>
                ) : (
                  (c?.car_title ?? "—")
                )}
              </p>
              {r.details && <p className="mt-2 whitespace-pre-line rounded-2xl bg-sf px-4 py-3 text-sm text-tx">{r.details}</p>}

              <details open={status === "open"} className="mt-4 rounded-2xl border border-ln">
                <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold text-tx">
                  ข้อความในแชท ({messages.length === TRANSCRIPT ? `${TRANSCRIPT} ล่าสุด` : messages.length})
                </summary>
                <ol className="max-h-96 space-y-1.5 overflow-y-auto border-t border-ln p-4 text-sm">
                  {messages.length === 0 && <li className="text-mu">ยังไม่มีข้อความ</li>}
                  {messages.map((m, i) => {
                    const isReported = m.sender_id === reported?.id;
                    const newDay = i === 0 || dayLabel(messages[i - 1].created_at) !== dayLabel(m.created_at);
                    return (
                      <li key={m.id}>
                        {newDay && <p className="my-2 text-center text-xs text-mu">{dayLabel(m.created_at)}</p>}
                        <div className="flex gap-2">
                          <span className="w-12 shrink-0 text-xs tabular-nums text-mu">{clockTime(m.created_at)}</span>
                          <span
                            className={`shrink-0 text-xs font-semibold ${isReported ? "text-red-600 dark:text-red-400" : "text-mu"}`}
                          >
                            {isReported ? "ผู้ถูกรายงาน" : "ผู้รายงาน"}
                          </span>
                          <span className="min-w-0 whitespace-pre-line break-words text-tx">{m.body}</span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </details>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ln pt-4">
                {status === "open" ? (
                  <>
                    {reported && !reported.banned_at && reported.role !== "admin" && (
                      <form action={banUser.bind(null, reported.id)}>
                        <input type="hidden" name="reason" value={`รายงานแชท: ${chatReportReasonLabel[r.reason]}`} />
                        <ActionButton
                          tone="danger"
                          confirmText={`ระงับบัญชี ${reported.display_name ?? "ผู้ใช้นี้"}? ประกาศทั้งหมดจะถูกซ่อนและส่งแชทไม่ได้`}
                        >
                          ระงับบัญชีผู้ถูกรายงาน
                        </ActionButton>
                      </form>
                    )}
                    <form action={closeChatReport.bind(null, r.id, "resolved")}>
                      <ActionButton>จัดการแล้ว</ActionButton>
                    </form>
                    <form action={closeChatReport.bind(null, r.id, "dismissed")}>
                      <ActionButton>ไม่ผิดกฎ ปิดเรื่อง</ActionButton>
                    </form>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-mu">
                      {reportStatusLabel[r.status]}
                      {r.resolved_at ? ` · ${dateTime.format(new Date(r.resolved_at))}` : ""}
                    </span>
                    <form action={reopenChatReport.bind(null, r.id)}>
                      <ActionButton>เปิดเรื่องใหม่</ActionButton>
                    </form>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function PersonLink({ p }: { p: Person | null }) {
  if (!p) return <span className="font-semibold">ผู้ใช้ที่ถูกลบ</span>;
  return (
    <Link href={`/admin/cars?seller=${p.id}`} className="font-semibold hover:text-ac2">
      {p.display_name ?? "ไม่ระบุชื่อ"}
    </Link>
  );
}
