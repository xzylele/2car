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

export type MessageKind = "text" | "offer" | "appointment" | "event" | "reminder";

export type Message = {
  id: number;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  /** 0011_offers_appointments.sql; missing (= text) before that migration. */
  kind?: MessageKind;
  /** The offer or appointment a card / event message is about. */
  ref_id?: string | null;
};

export type OfferStatus = "pending" | "accepted" | "declined" | "countered" | "withdrawn";
export type Offer = {
  id: string;
  conversation_id: string;
  from_id: string;
  to_id: string;
  amount: number;
  status: OfferStatus;
  created_at: string;
  responded_at: string | null;
};

export type AppointmentStatus = "pending" | "confirmed" | "declined" | "cancelled" | "rescheduled";
export type Appointment = {
  id: string;
  conversation_id: string;
  proposer_id: string;
  other_id: string;
  starts_at: string;
  place: string;
  note: string | null;
  status: AppointmentStatus;
  created_at: string;
};

export const offerStatusLabel: Record<OfferStatus, string> = {
  pending: "รอตอบ",
  accepted: "ตกลงราคาแล้ว",
  declined: "ไม่รับข้อเสนอ",
  countered: "เสนอราคากลับแล้ว",
  withdrawn: "ยกเลิกแล้ว",
};

export const appointmentStatusLabel: Record<AppointmentStatus, string> = {
  pending: "รอยืนยัน",
  confirmed: "ยืนยันนัดแล้ว",
  declined: "สะดวกไม่ได้",
  cancelled: "ยกเลิกนัดแล้ว",
  rescheduled: "เปลี่ยนเวลาแล้ว",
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

/** Thai text for errors raised by 0008_chat.sql and 0011_offers_appointments.sql. */
export function chatErrorText(message: string) {
  if (message.includes("already_answered")) return "รายการนี้ถูกตอบไปแล้ว รีเฟรชหน้าเพื่อดูสถานะล่าสุด";
  if (message.includes("unavailable")) return "รถคันนี้ขายแล้วหรือไม่เปิดขาย เสนอราคาไม่ได้";
  if (message.includes("too_soon")) return "เลือกเวลานัดล่วงหน้าอย่างน้อย 30 นาที";
  if (message.includes("too_far")) return "นัดล่วงหน้าได้ไม่เกิน 60 วัน";
  if (message.includes("not_allowed")) return "คุณทำรายการนี้ไม่ได้";
  if (message.includes("invalid")) return "ข้อมูลไม่ถูกต้อง ตรวจสอบแล้วลองอีกครั้ง";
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

/** "ส. 12 ธ.ค. 2569 · 14:30" (Bangkok time). */
export function appointmentTime(iso: string) {
  const t = bangkok(iso);
  return `${WEEKDAYS[t.wd]} ${t.day} ${MONTHS[t.m]} ${t.y + 543} · ${t.hh}:${t.mm} น.`;
}

/** Date (YYYY-MM-DD) and time (HH:MM) picked in Bangkok time, as an ISO timestamp. */
export function bangkokIso(date: string, time: string) {
  return new Date(`${date}T${time}:00+07:00`).toISOString();
}

/** Today in Bangkok as YYYY-MM-DD, `offsetDays` from now. */
export function bangkokDate(offsetDays = 0, now = new Date()) {
  return new Date(now.getTime() + 7 * 3600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/** A calendar file for a confirmed appointment (opens in Google / Apple / Outlook calendars). */
export function appointmentIcs(a: Pick<Appointment, "id" | "starts_at" | "place" | "note">, title: string) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  // iCalendar text: escape \ ; , and turn line breaks into "\n".
  const esc = (v: string) => v.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
  const start = new Date(a.starts_at);
  const end = new Date(start.getTime() + 3600_000);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//2car//appointment//TH",
    "BEGIN:VEVENT",
    `UID:${a.id}@2car`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(title)}`,
    `LOCATION:${esc(a.place)}`,
    a.note ? `DESCRIPTION:${esc(a.note)}` : "",
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}
