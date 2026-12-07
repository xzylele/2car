export type ContactTopic = "question" | "problem" | "report" | "privacy" | "other";

export const CONTACT_TOPICS: Record<ContactTopic, string> = {
  question: "สอบถามการใช้งาน",
  problem: "แจ้งปัญหาเว็บไซต์",
  report: "แจ้งการโกง / ผู้ใช้ที่น่าสงสัย",
  privacy: "ข้อมูลส่วนบุคคล (PDPA)",
  other: "อื่น ๆ",
};
