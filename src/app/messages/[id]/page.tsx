import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { requireUser } from "@/lib/auth";
import { sortedImages, statusLabel } from "@/lib/cars";
import type { Appointment, ChatPerson, Conversation, Message, Offer } from "@/lib/chat";
import { otherId } from "@/lib/chat";
import { formatPrice } from "@/lib/format";
import { carImageUrl } from "@/lib/supabase/env";
import { setChatBlocked } from "../actions";
import { ChatThread } from "./chat-thread";
import { ReportChatButton } from "./report-chat-button";

export const metadata: Metadata = { title: "แชท", robots: { index: false } };

const HISTORY = 200;

// Server component, rendered once per request: the time it ran is what the client hydrates with.
const requestTime = () => Date.now();

export default function ThreadPage({ params }: PageProps<"/messages/[id]">) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Link href="/messages" className="text-sm text-mu hover:text-ac2">
        ← ข้อความทั้งหมด
      </Link>
      <Suspense fallback={<div className="mt-4 h-[60vh] animate-pulse rounded-3xl bg-sf" />}>
        <Thread params={params} />
      </Suspense>
    </div>
  );
}

type CarInfo = {
  id: string;
  price: number;
  province: string;
  status: keyof typeof statusLabel;
  car_images: { storage_path: string; sort_order: number }[];
};

async function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await requireUser(`/messages/${id}`);

  const { data: conv } = await supabase.from("conversations").select("*").eq("id", id).maybeSingle();
  const c = conv as Conversation | null;
  // Admins can read any row through RLS, but this page is only for the two people in the chat.
  if (!c || (c.buyer_id !== user.id && c.seller_id !== user.id)) notFound();

  const [otherRes, msgRes, carRes, offersRes, apptRes, saleRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", otherId(c, user.id)).maybeSingle(),
    supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", c.id)
      .order("id", { ascending: false })
      .limit(HISTORY),
    c.car_id
      ? supabase
          .from("cars")
          .select("id, price, province, status, car_images(storage_path, sort_order)")
          .eq("id", c.car_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    // Both tables come with 0011_offers_appointments.sql; before that they error and stay empty.
    supabase.from("offers").select("*").eq("conversation_id", c.id),
    supabase.from("appointments").select("*").eq("conversation_id", c.id),
    // 0012_reviews.sql: was the car sold to this buyer, and did they review the seller?
    supabase.from("sales").select("conversation_id, reviews(rating)").eq("conversation_id", c.id).maybeSingle(),
  ]);
  const sale = saleRes.error ? null : (saleRes.data as { reviews: { rating: number } | { rating: number }[] | null } | null);
  const saleReview = sale ? (Array.isArray(sale.reviews) ? sale.reviews[0] : sale.reviews) : null;
  const other = otherRes.data as ChatPerson | null;
  const messages = ((msgRes.data ?? []) as Message[]).reverse();
  const car = carRes.data as CarInfo | null;
  const cover = car ? sortedImages(car)[0] : undefined;
  const role = c.seller_id === user.id ? "ผู้ซื้อ" : "ผู้ขาย";
  const name = other?.display_name ?? "ไม่ระบุชื่อ";

  return (
    <div className="mt-4 flex h-[calc(100dvh-13rem)] min-h-[28rem] flex-col overflow-hidden rounded-3xl border border-ln bg-card">
      <header className="flex items-center gap-3 border-b border-ln p-3 sm:p-4">
        <Avatar path={other?.avatar_path} name={name} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-tx">
            {c.seller_id === user.id ? (
              name
            ) : (
              <Link href={`/sellers/${c.seller_id}`} className="hover:text-ac2">
                {name}
              </Link>
            )}
            <span className="ml-2 text-xs font-normal text-mu">{role}</span>
          </p>
          {car ? (
            <Link href={`/cars/${car.id}`} className="block truncate text-xs text-mu hover:text-ac2">
              {c.car_title} · <span className="font-semibold text-ac2 dark:text-ac">{formatPrice(car.price)}</span>
              {car.status !== "active" && ` · ${statusLabel[car.status]}`}
            </Link>
          ) : (
            <p className="truncate text-xs text-mu">{c.car_title} · ประกาศนี้ถูกลบแล้ว</p>
          )}
        </div>
        {cover && car && (
          <Link href={`/cars/${car.id}`} className="relative hidden size-12 shrink-0 overflow-hidden rounded-xl bg-sf sm:block">
            <Image src={carImageUrl(cover.storage_path)} alt="" fill sizes="48px" className="object-cover" />
          </Link>
        )}
        <ReportChatButton conversationId={c.id} otherName={name} />
        {(!c.blocked_by || c.blocked_by === user.id) && (
          <form action={setChatBlocked.bind(null, c.id, !c.blocked_by)}>
            <button
              type="submit"
              className="rounded-full px-3 py-1.5 text-xs text-mu hover:bg-sf hover:text-tx"
            >
              {c.blocked_by ? "เลิกบล็อก" : "บล็อก"}
            </button>
          </form>
        )}
      </header>

      {sale && (
        <Link
          href="/my/reviews"
          className="flex items-center gap-2 border-b border-ln bg-amber-400/10 px-4 py-2.5 text-sm text-tx transition-colors hover:bg-amber-400/20"
        >
          <span aria-hidden>⭐</span>
          <span className="min-w-0 flex-1 truncate">
            {c.buyer_id === user.id
              ? saleReview
                ? `คุณให้คะแนนผู้ขาย ${saleReview.rating} ดาวแล้ว`
                : "ผู้ขายยืนยันว่าขายรถคันนี้ให้คุณแล้ว — ให้คะแนนผู้ขายหน่อย"
              : saleReview
                ? `ผู้ซื้อให้คะแนนคุณ ${saleReview.rating} ดาว`
                : "คุณยืนยันว่าขายรถคันนี้ให้ผู้ซื้อคนนี้แล้ว รอผู้ซื้อรีวิว"}
          </span>
          <span className="shrink-0 font-semibold text-ac2 dark:text-ac">
            {c.buyer_id === user.id ? (saleReview ? "ดู / แก้ไข →" : "รีวิวเลย →") : saleReview ? "ตอบรีวิว →" : ""}
          </span>
        </Link>
      )}

      <ChatThread
        conversationId={c.id}
        me={user.id}
        otherName={name}
        initialMessages={messages}
        blocked={c.blocked_by ? (c.blocked_by === user.id ? "by_me" : "by_other") : null}
        initialOffers={offersRes.error ? [] : ((offersRes.data ?? []) as Offer[])}
        initialAppointments={apptRes.error ? [] : ((apptRes.data ?? []) as Appointment[])}
        role={c.seller_id === user.id ? "seller" : "buyer"}
        askingPrice={car?.price ?? null}
        carAvailable={!!car && car.status !== "sold" && !offersRes.error}
        carTitle={c.car_title}
        province={car?.province ?? null}
        now={requestTime()}
      />
    </div>
  );
}
