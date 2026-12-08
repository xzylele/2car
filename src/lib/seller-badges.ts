import { type SellerTrust, isFastReplier } from "./seller-trust";
import type { SellerRating } from "./reviews";

// ---------------------------------------------------------------------------
// Seller badges, earned from numbers the site already keeps (seller_trust and
// seller_rating). Pure, so public pages show the earned ones and "ประกาศของฉัน"
// shows the seller how close they are to the rest.
// ---------------------------------------------------------------------------

export type BadgeKey = "verified" | "fast" | "sold" | "rated" | "veteran" | "shop";

export type Badge = {
  key: BadgeKey;
  label: string;
  /** What it means, for buyers (title / tooltip). */
  hint: string;
  /** How to earn it, for the seller. */
  how: string;
  earned: boolean;
  /** 0..1 towards earning it, when that can be counted. */
  progress?: number;
  /** "3 / 5 คัน", shown with progress. */
  progressLabel?: string;
};

export const SOLD_BADGE = 5;
export const RATED_MIN_REVIEWS = 3;
export const RATED_MIN_AVG = 4.5;
const YEAR_MS = 365 * 86_400_000;

export function sellerBadges(
  trust: SellerTrust | null,
  rating: SellerRating | null,
  hasShop: boolean,
  now: number,
): Badge[] {
  const sold = trust?.sold_count ?? 0;
  const reviews = rating?.rating_count ?? 0;
  const avg = rating?.rating_avg ?? 0;
  const chats = trust?.chat_count ?? 0;
  const memberMs = trust ? now - new Date(trust.member_since).getTime() : 0;
  const fast = !!trust && isFastReplier(trust);

  return [
    {
      key: "verified",
      label: "ผู้ขายแนะนำ",
      hint: "ทีมงาน 2car ตรวจสอบผู้ขายรายนี้แล้ว",
      how: "ทีมงานตรวจสอบตัวตนและประวัติการขาย ติดต่อทีมงานได้ที่หน้าติดต่อเรา",
      earned: !!trust?.verified_at,
    },
    {
      key: "fast",
      label: "ตอบไว",
      hint: "ตอบแชทส่วนใหญ่ภายใน 1 ชั่วโมง (90 วันล่าสุด)",
      how: "ตอบแชทอย่างน้อย 80% และส่วนใหญ่ภายใน 1 ชั่วโมง (นับเมื่อมีแชทตั้งแต่ 3 แชทใน 90 วัน)",
      earned: fast,
      ...(fast || chats >= 3
        ? {}
        : { progress: chats / 3, progressLabel: `แชท ${chats} / 3` }),
    },
    {
      key: "sold",
      label: `ขายแล้ว ${SOLD_BADGE}+ คัน`,
      hint: `ขายรถผ่าน 2car ไปแล้วอย่างน้อย ${SOLD_BADGE} คัน`,
      how: `กด "ตั้งเป็นขายแล้ว" ทุกครั้งที่ขายได้ ครบ ${SOLD_BADGE} คันได้ป้ายนี้`,
      earned: sold >= SOLD_BADGE,
      progress: Math.min(sold / SOLD_BADGE, 1),
      progressLabel: `${Math.min(sold, SOLD_BADGE)} / ${SOLD_BADGE} คัน`,
    },
    {
      key: "rated",
      label: "รีวิวดีเยี่ยม",
      hint: `คะแนนรีวิวเฉลี่ย ${RATED_MIN_AVG} ดาวขึ้นไป จากผู้ซื้อจริง`,
      how: `ได้รีวิวเฉลี่ย ${RATED_MIN_AVG} ดาวขึ้นไป อย่างน้อย ${RATED_MIN_REVIEWS} รีวิว (ระบุผู้ซื้อตอนขาย เพื่อให้เขารีวิวได้)`,
      earned: reviews >= RATED_MIN_REVIEWS && avg >= RATED_MIN_AVG,
      progress: Math.min(reviews / RATED_MIN_REVIEWS, 1),
      progressLabel: `${Math.min(reviews, RATED_MIN_REVIEWS)} / ${RATED_MIN_REVIEWS} รีวิว${reviews > 0 ? ` · เฉลี่ย ${avg.toFixed(1)}` : ""}`,
    },
    {
      key: "veteran",
      label: "สมาชิก 1 ปี+",
      hint: "อยู่กับ 2car มาแล้วมากกว่า 1 ปี",
      how: "เป็นสมาชิกครบ 1 ปี",
      earned: memberMs >= YEAR_MS,
      progress: Math.min(Math.max(memberMs / YEAR_MS, 0), 1),
      progressLabel: `${Math.min(Math.floor(memberMs / (30 * 86_400_000)), 12)} / 12 เดือน`,
    },
    {
      key: "shop",
      label: "เต็นท์รถ",
      hint: "ผู้ขายรายนี้มีหน้าร้านบน 2car",
      how: "ตั้งชื่อลิงก์หน้าร้านที่หน้าโปรไฟล์ แล้วจะได้ลิงก์สั้น /shop/ชื่อร้าน",
      earned: hasShop,
    },
  ];
}
