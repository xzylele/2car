import { formatNumber } from "@/lib/format";
import { getSellerTrust, isFastReplier, monthYear, replyWithin } from "@/lib/seller-trust";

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

/** Trust facts for a seller (async, wrap in Suspense). */
export async function SellerTrustList({ sellerId, hideBadge = false }: { sellerId: string; hideBadge?: boolean }) {
  const t = await getSellerTrust(sellerId);
  if (!t) return null;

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
      {((t.verified_at && !hideBadge) || isFastReplier(t)) && (
        <div className="flex flex-wrap gap-1.5">
          {t.verified_at && !hideBadge && <VerifiedBadge size="md" />}
          {isFastReplier(t) && <FastReplyBadge />}
        </div>
      )}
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

/** Badge for sellers who answer most chats within an hour. */
export function FastReplyBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-ac px-2.5 py-1 text-xs font-semibold text-on"
      title="ตอบแชทส่วนใหญ่ภายใน 1 ชั่วโมง (90 วันล่าสุด)"
    >
      <svg viewBox="0 0 20 20" aria-hidden className="size-3.5" fill="currentColor">
        <path d="M11.3 1.6a.7.7 0 0 1 .4.8L10.6 8h4.7a.7.7 0 0 1 .5 1.2l-7 8.6a.7.7 0 0 1-1.2-.6L8.7 11H4.7a.7.7 0 0 1-.5-1.2l6.3-8a.7.7 0 0 1 .8-.2Z" />
      </svg>
      ตอบไว
    </span>
  );
}
