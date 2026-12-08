import { formatNumber } from "@/lib/format";
import { getSellerRating } from "@/lib/reviews";
import { type Badge, type BadgeKey, sellerBadges } from "@/lib/seller-badges";
import { getSellerTrust, monthYear, replyWithin } from "@/lib/seller-trust";

/** Server time for the "member for a year" badge, read after the data fetches. */
const requestTime = () => Date.now();

/** Badge for sellers an admin marked as recommended. */
export function VerifiedBadge({ size = "sm" }: { size?: "sm" | "md" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-emerald-700 font-semibold text-white ${
        size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]"
      }`}
      title="ทีมงาน 2car ตรวจสอบผู้ขายรายนี้แล้ว"
    >
      <svg viewBox="0 0 20 20" aria-hidden className="size-3.5" fill="currentColor">
        <path d="M10 1.5 3.5 4v5c0 4.2 2.8 7.8 6.5 9 3.7-1.2 6.5-4.8 6.5-9V4L10 1.5Zm3.4 6.3-4 4.2a.8.8 0 0 1-1.1 0l-2-2a.8.8 0 1 1 1.1-1.1l1.4 1.4 3.5-3.6a.8.8 0 0 1 1.1 1.1Z" />
      </svg>
      ผู้ขายแนะนำ
    </span>
  );
}

/** Trust facts and earned badges for a seller (async, wrap in Suspense). */
export async function SellerTrustList({
  sellerId,
  hasShop = false,
  hideBadge = false,
}: {
  sellerId: string;
  /** The seller has a shop page (profiles.shop_slug). */
  hasShop?: boolean;
  /** Leave out "ผู้ขายแนะนำ" where the page header already shows it. */
  hideBadge?: boolean;
}) {
  const [t, rating] = await Promise.all([getSellerTrust(sellerId), getSellerRating(sellerId)]);
  if (!t) return null;
  const badges = sellerBadges(t, rating, hasShop, requestTime()).filter(
    (b) => b.earned && !(hideBadge && b.key === "verified"),
  );

  const items: { text: string; tone: "good" | "plain" | "warn" }[] = [
    { text: `สมาชิกตั้งแต่ ${monthYear.format(new Date(t.member_since))}`, tone: "plain" },
  ];
  if (t.sold_count > 0) items.push({ text: `ขายไปแล้ว ${formatNumber(t.sold_count)} คัน`, tone: "good" });
  items.push({ text: `ประกาศที่เปิดขาย ${formatNumber(t.live_count)} คัน`, tone: "plain" });
  if (t.reply_rate != null) {
    const speed = t.reply_minutes != null ? ` · มักตอบ${replyWithin(t.reply_minutes)}` : "";
    items.push({ text: `ตอบแชท ${t.reply_rate}%${speed}`, tone: t.reply_rate >= 80 ? "good" : "plain" });
  }
  items.push(
    t.upheld_reports === 0
      ? { text: "ไม่มีประวัติถูกร้องเรียน", tone: "good" }
      : { text: `เคยถูกร้องเรียนและทีมงานยืนยัน ${formatNumber(t.upheld_reports)} ครั้ง`, tone: "warn" },
  );

  return (
    <div className="mt-3 space-y-2">
      {badges.length > 0 && <BadgeRow badges={badges} />}
      <ul className="space-y-1 text-sm">
        {items.map((i) => (
          <li
            key={i.text}
            className={`flex items-center gap-2 ${
              i.tone === "warn" ? "text-amber-800 dark:text-amber-300" : "text-tx"
            }`}
          >
            <span
              aria-hidden
              className={`size-1.5 shrink-0 rounded-full ${
                i.tone === "good" ? "bg-emerald-600" : i.tone === "warn" ? "bg-amber-500" : "bg-mu"
              }`}
            />
            {i.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

const BADGE_ICON: Record<BadgeKey, string> = {
  verified: "M10 1.5 3.5 4v5c0 4.2 2.8 7.8 6.5 9 3.7-1.2 6.5-4.8 6.5-9V4L10 1.5Zm3.4 6.3-4 4.2a.8.8 0 0 1-1.1 0l-2-2a.8.8 0 1 1 1.1-1.1l1.4 1.4 3.5-3.6a.8.8 0 0 1 1.1 1.1Z",
  fast: "M11.3 1.6a.7.7 0 0 1 .4.8L10.6 8h4.7a.7.7 0 0 1 .5 1.2l-7 8.6a.7.7 0 0 1-1.2-.6L8.7 11H4.7a.7.7 0 0 1-.5-1.2l6.3-8a.7.7 0 0 1 .8-.2Z",
  sold: "M5 3h10v2.5A5 5 0 0 1 11 10.4V13h2.5a1 1 0 0 1 1 1v3h-9v-3a1 1 0 0 1 1-1H9v-2.6A5 5 0 0 1 5 5.5V3Zm-3 1h2v2a2 2 0 0 1-2-2Zm14 0h2a2 2 0 0 1-2 2V4Z",
  rated: "m10 1.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8L10 1.8Z",
  veteran: "M6 2a1 1 0 0 1 1 1v1h6V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1Zm-2 7v7h12V9H4Zm2 2h3v3H6v-3Z",
  shop: "M3 3h14l1 4.5a2.5 2.5 0 0 1-4 2 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4-2L3 3Zm1 8.6a4 4 0 0 0 2-.1 4 4 0 0 0 4 0 4 4 0 0 0 4 0 4 4 0 0 0 2 .1V17H12v-4H8v4H4v-5.4Z",
};

/** Colours by kind: the admin-checked badge stays green, the earned ones share the brand colour. */
const BADGE_STYLE: Record<BadgeKey, string> = {
  verified: "bg-emerald-700 text-white",
  fast: "bg-ac text-on",
  sold: "bg-ac/15 text-ac2 dark:text-ac",
  rated: "bg-ac/15 text-ac2 dark:text-ac",
  veteran: "bg-sf text-tx",
  shop: "bg-inv text-invtx",
};

export function BadgeIcon({ badge, className = "size-3.5" }: { badge: BadgeKey; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={className} fill="currentColor">
      <path d={BADGE_ICON[badge]} />
    </svg>
  );
}

export function SellerBadge({ badge }: { badge: Pick<Badge, "key" | "label" | "hint"> }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${BADGE_STYLE[badge.key]}`}
      title={badge.hint}
    >
      <BadgeIcon badge={badge.key} />
      {badge.label}
    </span>
  );
}

export function BadgeRow({ badges }: { badges: Badge[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="ป้ายผู้ขาย">
      {badges.map((b) => (
        <li key={b.key}>
          <SellerBadge badge={b} />
        </li>
      ))}
    </ul>
  );
}
