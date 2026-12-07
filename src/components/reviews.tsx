import Link from "next/link";
import { formatNumber } from "@/lib/format";
import { type PublicReview, type SellerRating, getSellerRating, listSellerReviews } from "@/lib/reviews";
import { monthYear } from "@/lib/seller-trust";
import { Avatar } from "./avatar";

const STAR = "M10 1.6l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.5l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7L10 1.6Z";

/** Five stars, filled to the rating (supports halves for averages). */
export function Stars({ value, className = "size-4" }: { value: number; className?: string }) {
  return (
    <span className="inline-flex items-center" role="img" aria-label={`${value.toFixed(1)} จาก 5 ดาว`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className={`relative ${className}`} aria-hidden>
            <svg viewBox="0 0 20 20" className="absolute inset-0 size-full text-ln" fill="currentColor">
              <path d={STAR} />
            </svg>
            <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <svg viewBox="0 0 20 20" className={`${className} text-amber-400`} fill="currentColor">
                <path d={STAR} />
              </svg>
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** "★ 4.8 (12 รีวิว)" next to a seller's name; nothing when there are no reviews (async, wrap in Suspense). */
export async function SellerRatingInline({ sellerId, href }: { sellerId: string; href?: string }) {
  const r = await getSellerRating(sellerId);
  if (!r) return null;
  const body = (
    <>
      <Stars value={r.rating_avg} className="size-3.5" />
      <span className="font-semibold text-tx">{r.rating_avg.toFixed(1)}</span>
      <span className="text-mu">({formatNumber(r.rating_count)} รีวิว)</span>
    </>
  );
  const cls = "inline-flex items-center gap-1.5 text-sm";
  return href ? (
    <Link href={href} className={`${cls} hover:underline`}>
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  );
}

function Summary({ r }: { r: SellerRating }) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="shrink-0 text-center sm:w-36">
        <p className="font-display text-5xl font-bold text-tx">{r.rating_avg.toFixed(1)}</p>
        <Stars value={r.rating_avg} className="size-5" />
        <p className="mt-1 text-sm text-mu">{formatNumber(r.rating_count)} รีวิว</p>
      </div>
      <ul className="flex-1 space-y-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const n = r.stars[star - 1] ?? 0;
          return (
            <li key={star} className="flex items-center gap-2 text-sm">
              <span className="w-8 shrink-0 text-mu">{star} ★</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-sf">
                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(n / r.rating_count) * 100}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right text-mu">{formatNumber(n)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ReviewItem({ review, sellerName }: { review: PublicReview; sellerName: string }) {
  const name = review.buyer?.display_name ?? "ผู้ซื้อ";
  return (
    <li className="py-5">
      <div className="flex items-start gap-3">
        <Avatar path={review.buyer?.avatar_path} name={name} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-semibold text-tx">{name}</p>
            <span className="rounded-full bg-emerald-600/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              ✓ ซื้อจริง
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-mu">
            <Stars value={review.rating} className="size-3.5" />
            <span>{monthYear.format(new Date(review.created_at))}</span>
            <span className="truncate">· {review.car_title}</span>
          </div>
          {review.body && <p className="mt-2 whitespace-pre-line text-sm text-tx">{review.body}</p>}
          {review.reply && (
            <div className="mt-3 rounded-2xl border-l-4 border-ac bg-sf px-4 py-3 text-sm">
              <p className="text-xs font-semibold text-tx">คำตอบจาก {sellerName}</p>
              <p className="mt-1 whitespace-pre-line text-tx">{review.reply}</p>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/** Rating summary + newest reviews for the seller page (async, wrap in Suspense). */
export async function SellerReviews({ sellerId, sellerName }: { sellerId: string; sellerName: string }) {
  const [rating, reviews] = await Promise.all([getSellerRating(sellerId), listSellerReviews(sellerId)]);
  return (
    <section id="reviews" className="scroll-mt-24 rounded-2xl border border-ln bg-card p-6">
      <h2 className="text-lg font-semibold">รีวิวจากผู้ซื้อ</h2>
      {rating ? (
        <>
          <div className="mt-4">
            <Summary r={rating} />
          </div>
          <ul className="mt-2 divide-y divide-ln">
            {reviews.map((r) => (
              <ReviewItem key={r.id} review={r} sellerName={sellerName} />
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-sm text-mu">
          ยังไม่มีรีวิว — รีวิวมาจากผู้ซื้อที่ผู้ขายยืนยันว่าซื้อรถผ่าน 2car จริงเท่านั้น
        </p>
      )}
    </section>
  );
}
