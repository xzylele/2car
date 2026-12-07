import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { Stars } from "@/components/reviews";
import { requireUser } from "@/lib/auth";
import { REVIEW_EDIT_DAYS, type Review, type Sale } from "@/lib/reviews";
import { monthYear } from "@/lib/seller-trust";
import { ReplyForm, ReviewForm } from "./review-forms";

export const metadata: Metadata = { title: "รีวิว", robots: { index: false } };

type Person = { id: string; display_name: string | null; avatar_path: string | null };

// Rendered per request; decides whether a review can still be edited.
const requestTime = () => Date.now();

export default function MyReviewsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">รีวิว</h1>
      <p className="mt-1 text-mu">ให้คะแนนผู้ขายที่คุณซื้อรถด้วย และตอบรีวิวที่ผู้ซื้อเขียนถึงคุณ</p>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-3xl bg-sf" />}>
        <Reviews />
      </Suspense>
    </div>
  );
}

async function Reviews() {
  const { supabase, user } = await requireUser("/my/reviews");
  const [boughtRes, receivedRes] = await Promise.all([
    supabase.from("sales").select("*").eq("buyer_id", user.id).order("created_at", { ascending: false }),
    supabase.from("reviews").select("*").eq("seller_id", user.id).order("created_at", { ascending: false }),
  ]);

  if (boughtRes.error || receivedRes.error) {
    return (
      <div className="mt-6 rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        ยังใช้งานไม่ได้: ต้องรันไฟล์ <code>supabase/migrations/0012_reviews.sql</code> ใน Supabase ก่อน
      </div>
    );
  }

  const bought = (boughtRes.data ?? []) as Sale[];
  const received = (receivedRes.data ?? []) as Review[];
  const { data: mine } = bought.length
    ? await supabase.from("reviews").select("*").eq("buyer_id", user.id)
    : { data: [] };
  const myReviews = new Map(((mine ?? []) as Review[]).map((r) => [r.conversation_id, r]));

  const ids = [...new Set([...bought.map((s) => s.seller_id), ...received.map((r) => r.buyer_id)])];
  const { data: people } = ids.length
    ? await supabase.from("profiles").select("id, display_name, avatar_path").in("id", ids)
    : { data: [] };
  const byId = new Map(((people ?? []) as Person[]).map((p) => [p.id, p]));
  const nameOf = (id: string) => byId.get(id)?.display_name?.trim() || "ไม่ระบุชื่อ";
  const now = requestTime();

  const todo = bought.filter((s) => !myReviews.has(s.conversation_id));
  const done = bought.filter((s) => myReviews.has(s.conversation_id));
  const avg = received.length ? received.reduce((n, r) => n + r.rating, 0) / received.length : 0;

  return (
    <>
      {/* Buyer side */}
      <h2 className="mb-3 mt-8 flex items-center gap-2 font-semibold text-tx">
        รอให้คะแนน
        {todo.length > 0 && <span className="rounded-full bg-ac px-2 text-xs font-bold leading-5 text-on">{todo.length}</span>}
      </h2>
      {todo.length ? (
        <ul className="space-y-3">
          {todo.map((s) => (
            <li key={s.conversation_id} className="rounded-3xl border-[1.5px] border-ac/50 bg-card p-5">
              <PersonLine person={byId.get(s.seller_id)} name={nameOf(s.seller_id)} sub={`ผู้ขาย · ${s.car_title}`} href={`/sellers/${s.seller_id}`} />
              <div className="mt-4">
                <ReviewForm conversationId={s.conversation_id} sellerName={nameOf(s.seller_id)} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-3xl border border-dashed border-ln bg-card p-6 text-center text-sm text-mu">
          ไม่มีรายการรอรีวิว — เมื่อผู้ขายยืนยันว่าขายรถให้คุณผ่าน 2car คุณจะให้คะแนนผู้ขายได้ที่นี่
        </p>
      )}

      {done.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 font-semibold text-tx">รีวิวที่ฉันเขียน</h2>
          <ul className="space-y-3">
            {done.map((s) => {
              const r = myReviews.get(s.conversation_id)!;
              const editable = new Date(r.created_at).getTime() > now - REVIEW_EDIT_DAYS * 86_400_000;
              return (
                <li key={s.conversation_id} className="rounded-3xl border border-ln bg-card p-5">
                  <PersonLine person={byId.get(s.seller_id)} name={nameOf(s.seller_id)} sub={`ผู้ขาย · ${s.car_title}`} href={`/sellers/${s.seller_id}`} />
                  {r.hidden_at && <HiddenNote reason={r.hidden_reason} />}
                  {editable ? (
                    <details className="group mt-3">
                      <summary className="flex cursor-pointer list-none items-center gap-3">
                        <Stars value={r.rating} />
                        <span className="text-sm text-ac2 group-open:hidden dark:text-ac">แก้ไข</span>
                      </summary>
                      <div className="mt-3">
                        <ReviewForm conversationId={s.conversation_id} sellerName={nameOf(s.seller_id)} initial={r} />
                      </div>
                    </details>
                  ) : (
                    <div className="mt-3">
                      <Stars value={r.rating} />
                    </div>
                  )}
                  {r.body && <p className="mt-2 whitespace-pre-line text-sm text-tx">{r.body}</p>}
                  {r.reply && <SellerReply name={nameOf(s.seller_id)} text={r.reply} />}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {/* Seller side */}
      <h2 className="mb-3 mt-10 flex flex-wrap items-center gap-3 font-semibold text-tx">
        รีวิวที่ได้รับ
        {received.length > 0 && (
          <span className="flex items-center gap-1.5 text-sm font-normal text-mu">
            <Stars value={avg} className="size-3.5" /> {avg.toFixed(1)} · {received.length} รีวิว
          </span>
        )}
        <Link href={`/sellers/${user.id}#reviews`} className="ml-auto text-sm font-normal text-ac2 hover:underline dark:text-ac">
          ดูหน้าผู้ขายของฉัน →
        </Link>
      </h2>
      {received.length ? (
        <ul className="space-y-3">
          {received.map((r) => (
            <li key={r.id} className="rounded-3xl border border-ln bg-card p-5">
              <PersonLine
                person={byId.get(r.buyer_id)}
                name={nameOf(r.buyer_id)}
                sub={`${monthYear.format(new Date(r.created_at))} · ${r.car_title}`}
              />
              {r.hidden_at && <HiddenNote reason={r.hidden_reason} />}
              <div className="mt-3">
                <Stars value={r.rating} />
              </div>
              {r.body && <p className="mt-2 whitespace-pre-line text-sm text-tx">{r.body}</p>}
              {r.reply && <SellerReply name="คุณ" text={r.reply} />}
              <div className="mt-3">
                <ReplyForm reviewId={r.id} initial={r.reply} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-3xl border border-dashed border-ln bg-card p-6 text-center text-sm text-mu">
          ยังไม่มีรีวิว — ตอนตั้งประกาศเป็น &ldquo;ขายแล้ว&rdquo; ให้เลือกผู้ซื้อจากแชท แล้วผู้ซื้อจะรีวิวคุณได้
        </p>
      )}
    </>
  );
}

function PersonLine({ person, name, sub, href }: { person?: Person; name: string; sub: string; href?: string }) {
  const body = (
    <>
      <Avatar path={person?.avatar_path} name={name} size={40} />
      <span className="min-w-0">
        <span className="block truncate font-semibold text-tx">{name}</span>
        <span className="block truncate text-xs text-mu">{sub}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className="flex items-center gap-3 hover:text-ac2">
      {body}
    </Link>
  ) : (
    <div className="flex items-center gap-3">{body}</div>
  );
}

function SellerReply({ name, text }: { name: string; text: string }) {
  return (
    <div className="mt-3 rounded-2xl border-l-4 border-ac bg-sf px-4 py-3 text-sm">
      <p className="text-xs font-semibold text-tx">คำตอบจาก{name === "คุณ" ? "คุณ" : ` ${name}`}</p>
      <p className="mt-1 whitespace-pre-line text-tx">{text}</p>
    </div>
  );
}

function HiddenNote({ reason }: { reason: string | null }) {
  return (
    <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
      รีวิวนี้ถูกซ่อนโดยทีมงาน: {reason ?? "ไม่เป็นไปตามกฎ"}
    </p>
  );
}
