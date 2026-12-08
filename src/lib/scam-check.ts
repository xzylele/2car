// ---------------------------------------------------------------------------
// Scam signals in free text (chat messages, listing descriptions).
// Pure and dependency-free, so the chat (client) and the admin pages (server) share it.
// Tuned to miss rather than nag: a phone number or "ค่าโอน" (registration fee) is normal
// when selling a car, so only clearer signs are flagged.
// ---------------------------------------------------------------------------

export type ScamSignal = "deposit" | "bank" | "otp" | "link";

/** Asking for money before the buyer has seen the car. */
const DEPOSIT =
  /มัดจำ|เงินจอง|ค่าจอง|โอนจอง|จองก่อน|โอน(?:เงิน)?ก่อน|ค่า(?:ขนส่ง|ส่งรถ|ลากรถ|ดำเนินการ|ประกัน(?:การ)?จอง)|ค่าธรรมเนียม(?:ปลด|ปล่อย)/;
/** A bank or PromptPay word next to a long number, or a number written like an account. */
const BANK_WORD = /เลข(?:ที่)?บัญชี|บัญชี(?:ธนาคาร|ชื่อ)?|พร้อมเพย์|promptpay|กสิกร|kbank|ไทยพาณิชย์|\bscb\b|กรุงไทย|\bktb\b|กรุงศรี|\bttb\b|ออมสิน|\bbbl\b|ธ\.?\s?กรุงเทพ/i;
const LONG_NUMBER = /\d(?:[\s-]?\d){9,14}/;
const ACCOUNT_SHAPE = /\b\d{3}-\d-\d{5}-\d\b/;
const OTP = /\botp\b|รหัส\s*(?:otp|ยืนยัน|ผ่าน|\d{4,6}\b)|password|ส่งรหัส/i;
/** Links that are not to this site or LINE (LINE add links are normal for Thai sellers). */
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:xyz|top|link|click|info|shop|online|site|cc|vip)\b|\bbit\.ly\/|\btinyurl\.com\//gi;
const SAFE_LINK = /2carth\.vercel\.app|line\.me|lin\.ee/i;

export function scamSignals(text: string | null | undefined): ScamSignal[] {
  if (!text) return [];
  const out: ScamSignal[] = [];
  if (DEPOSIT.test(text)) out.push("deposit");
  if (ACCOUNT_SHAPE.test(text) || /พร้อมเพย์|promptpay/i.test(text) || (BANK_WORD.test(text) && LONG_NUMBER.test(text))) {
    out.push("bank");
  }
  if (OTP.test(text)) out.push("otp");
  if ((text.match(LINK) ?? []).some((l) => !SAFE_LINK.test(l))) out.push("link");
  return out;
}

/** What to tell the person reading a message with these signals. */
export const SCAM_WARNING: Record<ScamSignal, string> = {
  deposit: "อย่าโอนเงินจอง มัดจำ หรือค่าส่งรถ ก่อนเห็นรถคันจริงและเล่มทะเบียน",
  bank: "ก่อนโอน ตรวจว่าชื่อบัญชีตรงกับชื่อในเล่มทะเบียน และจ่ายหลังดูรถแล้วเท่านั้น",
  otp: "อย่าบอกรหัส OTP หรือรหัสผ่านกับใคร ทีมงาน 2car ไม่มีวันขอ",
  link: "ระวังลิงก์จากคนที่ไม่รู้จัก อย่ากรอกข้อมูลบัตรหรือบัญชีธนาคาร",
};

/** Short labels for the admin pages. */
export const SCAM_LABEL: Record<ScamSignal, string> = {
  deposit: "ขอเงินจอง/มัดจำ",
  bank: "ส่งเลขบัญชี",
  otp: "ขอรหัส OTP",
  link: "ลิงก์ภายนอก",
};
