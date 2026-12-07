export type ReportReason = "scam" | "wrong_info" | "sold" | "duplicate" | "inappropriate" | "other";
export type ReportStatus = "open" | "resolved" | "dismissed";

export const reportReasonLabel: Record<ReportReason, string> = {
  scam: "สงสัยว่าเป็นมิจฉาชีพ / หลอกโอนเงิน",
  wrong_info: "ข้อมูลรถไม่ตรงความจริง",
  sold: "รถขายไปแล้วแต่ยังลงประกาศ",
  duplicate: "ประกาศซ้ำ",
  inappropriate: "รูปหรือข้อความไม่เหมาะสม",
  other: "อื่นๆ",
};

export const reportStatusLabel: Record<ReportStatus, string> = {
  open: "รอตรวจสอบ",
  resolved: "จัดการแล้ว",
  dismissed: "ไม่ดำเนินการ",
};

export const REPORT_REASONS = Object.keys(reportReasonLabel) as ReportReason[];
