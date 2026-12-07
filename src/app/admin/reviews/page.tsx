import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Stars } from "@/components/reviews";
import { requireAdmin } from "@/lib/admin";
import type { Review } from "@/lib/reviews";
import { setReviewHidden } from "../actions";
import { Badge, Empty, dateTime } from "../parts";
import { ActionButton } from "../ui";

export const metadata: Metadata = { title: "รีวิว" };

type Person = { id: string; display_name: string | null };
type Row = Review & { buyer: Person | null; seller: Person | null };

const FILTERS = [
  { key: "all", label: "ล่าสุด" },
  { key: "low", label: "1–2 ดาว" },
  { key: "hidden", label: "ถูกซ่อน" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

export default function AdminReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">รีวิว</h1>
      <p className="mt-1 text-mu">ตรวจรีวิวผู้ขาย ซ่อนรีวิวที่หยาบคาย มีข้อมูลส่วนตัว หรือไม่เกี่ยวกับการซื้อขาย</p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <Reviews searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Reviews({ searchParams }: { searchParams: PageProps<"/admin/reviews">["searchParams"] }) {
  const sp = await searchParams;
  const filter: Filter = FILTERS.some((f) => f.key === sp.filter) ? (sp.filter as Filter) : "all";
  const { supabase } = await requireAdmin("/admin/reviews");

  let query = supabase
    .from("reviews")
    .select(
      `*, buyer:profiles!reviews_buyer_id_fkey(id, display_name),
       seller:profiles!reviews_seller_id_fkey(id, display_name)`,
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter === "low") query = query.lte("rating", 2);
  if (filter === "hidden") query = query.not("hidden_at", "is", null);
  const { data, error } = await query;

  if (error) {
    return (
      <div className="mt-6 rounded-3xl border border-ac/40 bg-sf p-6 text-sm text-tx">
        ยังเปิดหน้ารีวิวไม่ได้ — รัน <code className="font-semibold">supabase/migrations/0012_reviews.sql</code> ใน Supabase SQL
        Editor ก่อน
      </div>
    );
  }
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <nav className="mt-6 flex flex-wrap gap-2" aria-label="กรองรีวิว">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "all" ? "/admin/reviews" : `/admin/reviews?filter=${f.key}`}
            aria-current={f.key === filter ? "page" : undefined}
            className="chip rounded-full px-4 py-1.5 text-sm font-medium aria-[current=page]:border-ac aria-[current=page]:bg-ac aria-[current=page]:text-on"
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="mt-6">
          <Empty>ไม่มีรีวิวในหมวดนี้</Empty>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className={`rounded-3xl border border-ln bg-card p-5 ${r.hidden_at ? "opacity-75" : ""}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars value={r.rating} />
                {r.hidden_at && <Badge tone="danger">ซ่อนแล้ว: {r.hidden_reason ?? "-"}</Badge>}
                <span className="text-xs text-mu">{dateTime.format(new Date(r.created_at))}</span>
              </div>
              <p className="mt-2 text-sm text-mu">
                <b className="text-tx">{r.buyer?.display_name ?? "ไม่ระบุชื่อ"}</b> รีวิว{" "}
                <Link href={`/sellers/${r.seller_id}#reviews`} className="font-semibold text-tx hover:text-ac2">
                  {r.seller?.display_name ?? "ไม่ระบุชื่อ"}
                </Link>{" "}
                · {r.car_title}
              </p>
              {r.body ? (
                <p className="mt-2 whitespace-pre-line text-sm text-tx">{r.body}</p>
              ) : (
                <p className="mt-2 text-sm italic text-mu">ให้แต่ดาว ไม่มีข้อความ</p>
              )}
              {r.reply && (
                <p className="mt-2 rounded-2xl bg-sf px-3 py-2 text-sm text-tx">
                  <span className="text-xs font-semibold">ผู้ขายตอบ:</span> {r.reply}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {r.hidden_at ? (
                  <form action={setReviewHidden.bind(null, r.id, false)}>
                    <ActionButton>แสดงรีวิวอีกครั้ง</ActionButton>
                  </form>
                ) : (
                  <form action={setReviewHidden.bind(null, r.id, true)} className="flex flex-wrap items-center gap-2">
                    <select
                      name="reason"
                      aria-label="เหตุผลที่ซ่อน"
                      className="rounded-full border-[1.5px] border-ln bg-bg px-3 py-1.5 text-xs text-tx"
                    >
                      <option>ถ้อยคำหยาบคายหรือดูหมิ่น</option>
                      <option>มีข้อมูลส่วนตัว (เบอร์โทร ที่อยู่ เลขบัญชี)</option>
                      <option>ไม่เกี่ยวกับการซื้อขาย</option>
                      <option>สแปมหรือโฆษณา</option>
                    </select>
                    <ActionButton tone="danger" confirmText="ซ่อนรีวิวนี้จากหน้าสาธารณะ?">
                      ซ่อนรีวิว
                    </ActionButton>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
