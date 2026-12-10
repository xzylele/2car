import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  BellIcon,
  CalendarIcon,
  CarIcon,
  HandIcon,
  ShieldIcon,
  StarIcon,
  TagDownIcon,
} from "@/components/icons";
import { NotificationToggle } from "@/components/notification-toggle";
import { requireUser } from "@/lib/auth";
import { ClearAllButton, MarkAllRead, RemoveButton } from "./client";

export const metadata: Metadata = { title: "การแจ้งเตือน", robots: { index: false } };

type Notification = {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  href: string;
  created_at: string;
  read_at: string | null;
};

const LIMIT = 100;

const KIND_ICON: Record<string, (p: { className?: string }) => React.ReactNode> = {
  new_match: CarIcon,
  price_drop: TagDownIcon,
  offer: HandIcon,
  offer_reply: HandIcon,
  appointment: CalendarIcon,
  review: StarIcon,
  wanted_offer: HandIcon,
  car_hidden: ShieldIcon,
  expiring: BellIcon,
};

const dateTime = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

export default function NotificationsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">การแจ้งเตือน</h1>
      <p className="mt-1 text-mu">ข้อเสนอราคา นัดดูรถ รีวิว รถลดราคา และรถใหม่ที่ตรงกับการค้นหาของคุณ</p>
      <div className="mt-4">
        <NotificationToggle />
      </div>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-3xl bg-sf" />}>
        <NotificationList />
      </Suspense>
    </div>
  );
}

async function NotificationList() {
  const { supabase, user } = await requireUser("/notifications");
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, href, created_at, read_at")
    .eq("user_id", user.id)
    .order("id", { ascending: false })
    .limit(LIMIT);

  if (error) {
    return (
      <div className="mt-6 rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        ยังใช้งานไม่ได้: ต้องรันไฟล์ <code>supabase/migrations/0021_notifications.sql</code> ใน Supabase ก่อน
      </div>
    );
  }

  const items = (data ?? []) as Notification[];
  const fresh = items.filter((n) => !n.read_at);
  const older = items.filter((n) => n.read_at);

  if (items.length === 0) {
    return (
      <div className="mt-6 rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
        <BellIcon className="mx-auto size-8 text-ac2 dark:text-ac" />
        <p className="mt-3 font-medium text-tx">ยังไม่มีการแจ้งเตือน</p>
        <p className="mt-1 text-sm text-mu">
          บันทึกการค้นหาหรือกดหัวใจรถที่สนใจ แล้วเราจะบอกเมื่อมีรถใหม่หรือรถลดราคา
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/cars" className="btn rounded-full bg-ac px-5 py-2.5 text-sm font-semibold text-on">
            ไปหน้าค้นหารถ
          </Link>
          <Link href="/my/searches" className="btn rounded-full border border-ln px-5 py-2.5 text-sm font-semibold text-tx hover:bg-sf">
            การค้นหาที่บันทึก
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <MarkAllRead unread={fresh.length} />
      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-sm text-mu">
          {fresh.length > 0 ? `ใหม่ ${fresh.length} รายการ` : "อ่านครบทุกรายการแล้ว"}
        </p>
        <ClearAllButton />
      </div>
      {fresh.length > 0 && <Group title="ใหม่" items={fresh} />}
      {older.length > 0 && <Group title="ก่อนหน้านี้" items={older} />}
      <p className="mt-6 text-center text-xs text-mu">
        เก็บไว้ 90 วัน · ตั้งค่ารถใหม่ที่ต้องการได้ที่{" "}
        <Link href="/my/searches" className="text-ac2 underline-offset-2 hover:underline dark:text-ac">
          การค้นหาที่บันทึก
        </Link>
      </p>
    </>
  );
}

function Group({ title, items }: { title: string; items: Notification[] }) {
  return (
    <section className="mt-5">
      <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-mu">{title}</h2>
      <ul className="mt-2 divide-y divide-ln overflow-hidden rounded-3xl border border-ln bg-card">
        {items.map((n) => {
          const Icon = KIND_ICON[n.kind] ?? BellIcon;
          const unread = !n.read_at;
          return (
            <li key={n.id} className={`flex items-start gap-3 p-3 sm:p-4 ${unread ? "bg-ac/[0.06]" : ""}`}>
              <span
                aria-hidden
                className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                  unread ? "bg-ac text-on" : "bg-sf text-mu"
                }`}
              >
                <Icon className="size-5" />
              </span>
              <Link href={n.href} className="group min-w-0 flex-1">
                <p className={`text-sm text-tx group-hover:text-ac2 dark:group-hover:text-ac ${unread ? "font-semibold" : "font-medium"}`}>
                  {n.title}
                </p>
                {n.body && <p className="mt-0.5 line-clamp-2 text-sm text-mu">{n.body}</p>}
                <p className="mt-1 text-xs text-mu">
                  {unread && <span className="mr-1.5 inline-block size-2 rounded-full bg-ac align-middle" aria-label="ยังไม่อ่าน" />}
                  {dateTime.format(new Date(n.created_at))}
                </p>
              </Link>
              <RemoveButton id={n.id} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
