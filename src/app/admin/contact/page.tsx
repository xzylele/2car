import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { CONTACT_TOPICS, type ContactTopic } from "@/lib/contact";
import { setContactMessageDone } from "../actions";
import { Badge, Empty, dateTime } from "../parts";
import { ActionButton } from "../ui";

export const metadata: Metadata = { title: "ข้อความติดต่อ" };

type Row = {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  topic: ContactTopic;
  body: string;
  status: "open" | "done";
  created_at: string;
  handled_at: string | null;
};

export default function AdminContactPage({ searchParams }: PageProps<"/admin/contact">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">ข้อความติดต่อ</h1>
      <p className="mt-1 text-mu">ข้อความจากหน้า &ldquo;ติดต่อเรา&rdquo; ตอบกลับทางอีเมลของผู้ส่ง แล้วกด &ldquo;จัดการแล้ว&rdquo;</p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <Messages searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Messages({ searchParams }: { searchParams: PageProps<"/admin/contact">["searchParams"] }) {
  const sp = await searchParams;
  const status = sp.status === "done" ? "done" : "open";
  const { supabase } = await requireAdmin("/admin/contact");
  const { data, error } = await supabase
    .from("contact_messages")
    .select("*")
    .eq("status", status)
    .order("created_at", { ascending: status === "open" })
    .limit(100);

  if (error) {
    return (
      <div className="mt-6 rounded-3xl border border-ac/40 bg-sf p-6 text-sm text-tx">
        ยังเปิดหน้านี้ไม่ได้ — รัน <code className="font-semibold">supabase/migrations/0013_account_privacy.sql</code> ใน Supabase
        SQL Editor ก่อน
      </div>
    );
  }
  const rows = (data ?? []) as Row[];

  return (
    <>
      <nav className="mt-6 flex gap-2" aria-label="สถานะ">
        {(
          [
            ["open", "รอจัดการ"],
            ["done", "จัดการแล้ว"],
          ] as const
        ).map(([key, label]) => (
          <Link
            key={key}
            href={key === "open" ? "/admin/contact" : "/admin/contact?status=done"}
            aria-current={key === status ? "page" : undefined}
            className="chip rounded-full px-4 py-1.5 text-sm font-medium aria-[current=page]:border-ac aria-[current=page]:bg-ac aria-[current=page]:text-on"
          >
            {label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="mt-6">
          <Empty>{status === "open" ? "ไม่มีข้อความรอจัดการ" : "ยังไม่มีข้อความที่จัดการแล้ว"}</Empty>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((m) => (
            <li key={m.id} className="rounded-3xl border border-ln bg-card p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={m.topic === "report" || m.topic === "privacy" ? "accent" : "muted"}>{CONTACT_TOPICS[m.topic]}</Badge>
                <span className="text-xs text-mu">{dateTime.format(new Date(m.created_at))}</span>
                {m.handled_at && <span className="text-xs text-mu">· จัดการเมื่อ {dateTime.format(new Date(m.handled_at))}</span>}
              </div>
              <p className="mt-2 text-sm text-tx">
                <b>{m.name}</b>{" "}
                <a href={`mailto:${m.email}`} className="text-ac2 hover:underline dark:text-ac">
                  {m.email}
                </a>
                {m.user_id && (
                  <>
                    {" · "}
                    <Link href={`/sellers/${m.user_id}`} className="text-mu hover:text-tx">
                      ดูหน้าผู้ใช้
                    </Link>
                  </>
                )}
              </p>
              <p className="mt-2 whitespace-pre-line text-sm text-tx">{m.body}</p>
              <form action={setContactMessageDone.bind(null, m.id, status === "open")} className="mt-3">
                <ActionButton tone={status === "open" ? "accent" : "default"}>
                  {status === "open" ? "จัดการแล้ว" : "เปิดเรื่องอีกครั้ง"}
                </ActionButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
