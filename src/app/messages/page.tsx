import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { NotificationToggle } from "@/components/notification-toggle";
import { requireUser } from "@/lib/auth";
import { sortedImages } from "@/lib/cars";
import { type ChatPerson, type Conversation, isUnread, otherId, shortTime } from "@/lib/chat";
import { formatPrice } from "@/lib/format";
import { carImageUrl } from "@/lib/supabase/env";
import { LiveRefresh } from "./live-refresh";

export const metadata: Metadata = { title: "ข้อความ", robots: { index: false } };

export default function InboxPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">ข้อความ</h1>
      <p className="mt-1 text-mu">แชทกับผู้ซื้อและผู้ขาย โดยไม่ต้องให้เบอร์โทร</p>
      <div className="mt-4">
        <NotificationToggle />
      </div>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-3xl bg-sf" />}>
        <Inbox />
      </Suspense>
    </div>
  );
}

type CarInfo = { id: string; price: number; car_images: { storage_path: string; sort_order: number }[] };

async function Inbox() {
  const { supabase, user } = await requireUser("/messages");
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return (
      <p className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        ยังใช้งานไม่ได้: ต้องรันไฟล์ <code>supabase/migrations/0008_chat.sql</code> ใน Supabase ก่อน
      </p>
    );
  }

  // A buyer who opened a chat but never wrote: show it to them, not to the seller.
  const convs = ((data ?? []) as Conversation[]).filter((c) => c.last_message_at || c.buyer_id === user.id);

  if (convs.length === 0) {
    return (
      <>
        <LiveRefresh />
        <div className="mt-6 rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
          <p className="font-medium text-tx">ยังไม่มีข้อความ</p>
          <p className="mt-1 text-sm text-mu">กด &ldquo;แชทกับผู้ขาย&rdquo; ในหน้ารถที่สนใจเพื่อเริ่มคุย</p>
          <Link href="/cars" className="btn mt-5 inline-block rounded-full bg-ac px-5 py-2.5 text-sm font-semibold text-on">
            ไปหน้าค้นหารถ
          </Link>
        </div>
      </>
    );
  }

  const peopleIds = [...new Set(convs.map((c) => otherId(c, user.id)))];
  const carIds = [...new Set(convs.map((c) => c.car_id).filter((id): id is string => !!id))];
  const [peopleRes, carsRes] = await Promise.all([
    supabase.from("profiles").select("*").in("id", peopleIds),
    carIds.length
      ? supabase.from("cars").select("id, price, car_images(storage_path, sort_order)").in("id", carIds)
      : Promise.resolve({ data: [] }),
  ]);
  const people = new Map(((peopleRes.data ?? []) as ChatPerson[]).map((p) => [p.id, p]));
  const cars = new Map(((carsRes.data ?? []) as CarInfo[]).map((c) => [c.id, c]));
  const now = new Date();

  return (
    <>
      <LiveRefresh />
      <ul className="mt-6 divide-y divide-ln overflow-hidden rounded-3xl border border-ln bg-card">
        {convs.map((c) => {
          const other = people.get(otherId(c, user.id));
          const car = c.car_id ? cars.get(c.car_id) : undefined;
          const cover = car ? sortedImages(car)[0] : undefined;
          const unread = isUnread(c, user.id);
          const role = c.seller_id === user.id ? "ผู้ซื้อ" : "ผู้ขาย";
          return (
            <li key={c.id}>
              <Link href={`/messages/${c.id}`} className="flex items-center gap-3 p-4 transition-colors hover:bg-sf">
                <div className="relative">
                  <Avatar path={other?.avatar_path} name={other?.display_name} size={48} />
                  {unread && (
                    <span className="absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-card bg-ac" aria-label="ยังไม่ได้อ่าน" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className={`truncate ${unread ? "font-bold" : "font-semibold"} text-tx`}>
                      {other?.display_name ?? "ไม่ระบุชื่อ"}
                      <span className="ml-2 text-xs font-normal text-mu">{role}</span>
                    </p>
                    {c.last_message_at && (
                      <span className={`shrink-0 text-xs ${unread ? "font-semibold text-ac2 dark:text-ac" : "text-mu"}`}>
                        {shortTime(c.last_message_at, now)}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-mu">
                    {c.car_title}
                    {car && ` · ${formatPrice(car.price)}`}
                  </p>
                  <p className={`mt-0.5 truncate text-sm ${unread ? "font-medium text-tx" : "text-mu"}`}>
                    {c.last_message_preview
                      ? `${c.last_sender_id === user.id ? "คุณ: " : ""}${c.last_message_preview}`
                      : "ยังไม่มีข้อความ"}
                  </p>
                </div>
                <div className="relative hidden size-14 shrink-0 overflow-hidden rounded-xl bg-sf sm:block">
                  {cover && <Image src={carImageUrl(cover.storage_path)} alt="" fill sizes="56px" className="object-cover" />}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
