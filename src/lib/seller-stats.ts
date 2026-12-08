import type { Car } from "./cars";

export const STATS_DAYS = 14;
export const BUMP_HOURS = 24;

export type DailyRow = { car_id: string; day: string; views: number; phone: number; line: number };

export type CarStats = {
  /** Views per day, oldest first, STATS_DAYS long. */
  daily: number[];
  views: number;
  phone: number;
  line: number;
  favorites: number;
  /** Chats buyers started in the last STATS_DAYS days (that have at least one message). */
  chats: number;
};

/** Bangkok calendar day as YYYY-MM-DD, `offset` days from today. */
export function bangkokDay(offset = 0, now = new Date()) {
  const d = new Date(now.getTime() + 7 * 3600_000 + offset * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export function buildStats(carIds: string[], rows: DailyRow[], favorites: Map<string, number>, now = new Date()) {
  const days = Array.from({ length: STATS_DAYS }, (_, i) => bangkokDay(i - (STATS_DAYS - 1), now));
  const index = new Map(days.map((d, i) => [d, i]));
  const out = new Map<string, CarStats>();
  for (const id of carIds) {
    out.set(id, { daily: Array(STATS_DAYS).fill(0), views: 0, phone: 0, line: 0, favorites: favorites.get(id) ?? 0, chats: 0 });
  }
  for (const r of rows) {
    const s = out.get(r.car_id);
    const i = index.get(r.day);
    if (!s || i === undefined) continue;
    s.daily[i] += r.views;
    s.views += r.views;
    s.phone += r.phone;
    s.line += r.line;
  }
  return out;
}

/** Up to two short hints for a live listing. */
export function listingTips(
  car: Car & { hidden_at?: string | null },
  stats: CarStats | undefined,
  now = new Date(),
) {
  if (car.hidden_at || (car.status !== "active" && car.status !== "reserved")) return [];
  const tips: string[] = [];
  const contacts = (stats?.phone ?? 0) + (stats?.line ?? 0) + (stats?.chats ?? 0);
  const ageDays = Math.floor((now.getTime() - new Date(car.created_at).getTime()) / 86_400_000);
  const photos = car.car_images?.length ?? 0;

  if (stats && stats.views >= 30 && contacts === 0) {
    tips.push(`มีคนดู ${stats.views} ครั้งใน ${STATS_DAYS} วัน แต่ยังไม่มีใครติดต่อ ลองเทียบราคากับคันอื่นในรุ่นเดียวกัน`);
  } else if (stats && ageDays >= 30 && contacts === 0) {
    tips.push(`ลงมา ${ageDays} วันแล้ว ยังไม่มีคนติดต่อใน ${STATS_DAYS} วันล่าสุด ลองลดราคาหรือกดดันประกาศ`);
  }
  if (photos < 5) {
    tips.push(`มีรูป ${photos} รูป ใส่เพิ่มให้ครบ 5 รูปขึ้นไป (หน้า ข้าง หลัง ภายใน เรือนไมล์) ผู้ซื้อจะมั่นใจขึ้น`);
  }
  if ("condition" in car && !car.condition) {
    tips.push("กรอกข้อมูลสภาพรถ (ไม่เคยชน ไม่เคยจมน้ำ เล่มพร้อมโอน) ประกาศจะได้ป้าย \"ไม่ชน ไม่จมน้ำ\" และผู้ซื้อกล้าทักมากขึ้น");
  }
  if ((car.description ?? "").trim().length < 60) {
    tips.push("เขียนรายละเอียดเพิ่ม เช่น ประวัติการซ่อม เข้าศูนย์ตลอดไหม มีชนหนักหรือไม่");
  }
  return tips.slice(0, 2);
}
