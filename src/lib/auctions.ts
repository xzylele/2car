/** Quick-sale auctions (0025_auctions.sql). */
export type Auction = {
  id: string;
  car_id: string;
  seller_id: string;
  start_price: number;
  min_increment: number;
  current_price: number | null;
  bid_count: number;
  ends_at: string;
  status: "open" | "ended" | "accepted" | "cancelled";
  created_at: string;
};

export type AuctionBid = {
  amount: number;
  created_at: string;
  bidder_no: number;
  /** Only for the seller and admins. */
  bidder_name: string | null;
  is_me: boolean;
};

export const AUCTION_HOURS = [24, 48, 72] as const;

/** Lowest bid accepted next. */
export const nextMinBid = (a: Pick<Auction, "current_price" | "min_increment" | "start_price">) =>
  a.current_price != null ? a.current_price + a.min_increment : a.start_price;

/** "2 วัน 03:04:05" / "03:04:05" until the end, or null when it has passed. */
export function timeLeft(endsAt: string, now: number) {
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const hms = [Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return d > 0 ? `${d} วัน ${hms}` : hms;
}

/** Short label for cards: "ปิดใน 5 ชม." */
export function endsInLabel(endsAt: string, now: number) {
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return "ปิดแล้ว";
  const h = ms / 3_600_000;
  if (h >= 24) return `ปิดใน ${Math.floor(h / 24)} วัน`;
  if (h >= 1) return `ปิดใน ${Math.floor(h)} ชม.`;
  return `ปิดใน ${Math.max(1, Math.round(ms / 60_000))} นาที`;
}
