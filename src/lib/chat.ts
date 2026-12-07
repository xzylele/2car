export const MAX_MESSAGE_LENGTH = 1000;

export type Conversation = {
  id: string;
  car_id: string | null;
  car_title: string;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  last_sender_id: string | null;
  buyer_last_read_at: string;
  seller_last_read_at: string;
  blocked_by: string | null;
};

export type Message = {
  id: number;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export type ChatPerson = { id: string; display_name: string | null; avatar_path?: string | null };

/** The other person in a conversation, from the viewer's side. */
export function otherId(c: Pick<Conversation, "buyer_id" | "seller_id">, me: string) {
  return c.buyer_id === me ? c.seller_id : c.buyer_id;
}

export function isUnread(c: Conversation, me: string) {
  if (!c.last_message_at || c.last_sender_id === me) return false;
  const readAt = c.buyer_id === me ? c.buyer_last_read_at : c.seller_last_read_at;
  return c.last_message_at > readAt;
}

/** Thai text for errors raised by 0008_chat.sql. */
export function chatErrorText(message: string) {
  if (message.includes("rate_limited")) return "ส่งข้อความเร็วเกินไป รอสักครู่แล้วลองใหม่";
  if (message.includes("blocked")) return "แชทนี้ถูกบล็อกแล้ว ส่งข้อความไม่ได้";
  if (message.includes("banned")) return "บัญชีของคุณถูกระงับ ส่งข้อความไม่ได้";
  return "ส่งข้อความไม่สำเร็จ ลองอีกครั้ง";
}

// Dates are built by hand (Bangkok time) so the server and the browser print exactly the same
// text: their Intl data differ (e.g. "จันทร์" vs "จ."), which breaks hydration.
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

function bangkok(iso: string | Date) {
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000);
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth(),
    day: d.getUTCDate(),
    wd: d.getUTCDay(),
    hh: String(d.getUTCHours()).padStart(2, "0"),
    mm: String(d.getUTCMinutes()).padStart(2, "0"),
  };
}

export function clockTime(iso: string) {
  const t = bangkok(iso);
  return `${t.hh}:${t.mm}`;
}

/** "จ. 7 ธ.ค. 2569" */
export function dayLabel(iso: string) {
  const t = bangkok(iso);
  return `${WEEKDAYS[t.wd]} ${t.day} ${MONTHS[t.m]} ${t.y + 543}`;
}

/** "14:05" for today, otherwise "7 ธ.ค.". */
export function shortTime(iso: string, now = new Date()) {
  const t = bangkok(iso);
  const n = bangkok(now);
  return t.y === n.y && t.m === n.m && t.day === n.day ? `${t.hh}:${t.mm}` : `${t.day} ${MONTHS[t.m]}`;
}

export const CHAT_REPORT_REASONS = ["scam", "harassment", "spam", "other"] as const;
export type ChatReportReason = (typeof CHAT_REPORT_REASONS)[number];
export const chatReportReasonLabel: Record<ChatReportReason, string> = {
  scam: "หลอกลวง / ขอให้โอนเงินก่อน",
  harassment: "พูดจาไม่สุภาพ / คุกคาม",
  spam: "สแปม / โฆษณา",
  other: "อื่นๆ",
};
