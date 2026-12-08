// ---------------------------------------------------------------------------
// Condition report: the seller's own checklist about a car, stored in cars.condition
// (0017_car_condition.sql). Pure, so the seller form, the car page and the cards share it.
// It is what the seller declares, not an inspection: the page says so.
// ---------------------------------------------------------------------------

export type Answer = "yes" | "no" | "unknown";

export type ConditionKey =
  | "no_major_crash"
  | "no_flood"
  | "no_fire"
  | "original_mileage"
  | "one_owner"
  | "book_ready"
  | "tax_current"
  | "service_history"
  | "engine_good"
  | "no_warning_lights"
  | "no_leaks"
  | "ac_cold"
  | "tires_good"
  | "inspection_ok"
  | "warranty";

export type ConditionItem = {
  key: ConditionKey;
  /** Stated as the good case: "ไม่เคยจมน้ำ". */
  label: string;
  /** Shown when the answer is "no". */
  noLabel: string;
  /** Weight in the score: the big-ticket history items count most. */
  weight: number;
  hint?: string;
};

export type ConditionGroup = { title: string; items: ConditionItem[] };

export const CONDITION_GROUPS: ConditionGroup[] = [
  {
    title: "ประวัติรถ",
    items: [
      { key: "no_major_crash", label: "ไม่เคยชนหนัก", noLabel: "เคยชนหนัก", weight: 3, hint: "ไม่เคยชนจนโครงสร้าง คานหรือแชสซีเสียหาย" },
      { key: "no_flood", label: "ไม่เคยจมน้ำ", noLabel: "เคยจมน้ำ", weight: 3, hint: "น้ำไม่เคยท่วมถึงพื้นในห้องโดยสาร" },
      { key: "no_fire", label: "ไม่เคยไฟไหม้", noLabel: "เคยไฟไหม้", weight: 2 },
      { key: "original_mileage", label: "เลขไมล์แท้ ไม่เคยปรับ", noLabel: "เลขไมล์อาจไม่ใช่ของแท้", weight: 2 },
      { key: "one_owner", label: "มือเดียวจากป้ายแดง", noLabel: "ผ่านมาหลายมือ", weight: 1 },
    ],
  },
  {
    title: "เอกสาร",
    items: [
      { key: "book_ready", label: "เล่มทะเบียนพร้อมโอน", noLabel: "เล่มยังไม่พร้อมโอน", weight: 2, hint: "ไม่ติดไฟแนนซ์ หรือปิดยอดและโอนได้ทันที" },
      { key: "tax_current", label: "ภาษีรถยนต์ไม่ขาด", noLabel: "ภาษีขาด", weight: 1 },
      { key: "service_history", label: "เข้าเช็กระยะตามกำหนด", noLabel: "ไม่มีประวัติเช็กระยะ", weight: 2, hint: "มีสมุดหรือประวัติจากศูนย์/อู่" },
    ],
  },
  {
    title: "สภาพตอนนี้",
    items: [
      { key: "engine_good", label: "เครื่องยนต์และเกียร์ปกติ", noLabel: "เครื่องยนต์หรือเกียร์มีอาการ", weight: 2, hint: "ไม่มีเสียงผิดปกติ เกียร์ไม่กระตุก" },
      { key: "no_warning_lights", label: "ไม่มีไฟเตือนบนหน้าปัด", noLabel: "มีไฟเตือนบนหน้าปัด", weight: 1 },
      { key: "no_leaks", label: "ไม่มีน้ำมันหรือน้ำยารั่วซึม", noLabel: "มีรอยรั่วซึม", weight: 1 },
      { key: "ac_cold", label: "แอร์เย็นปกติ", noLabel: "แอร์ไม่ค่อยเย็น", weight: 1 },
      { key: "tires_good", label: "ยางดอกเหลือเกินครึ่ง", noLabel: "ควรเปลี่ยนยางเร็วๆ นี้", weight: 1 },
    ],
  },
  {
    title: "ความมั่นใจ",
    items: [
      { key: "inspection_ok", label: "ให้นำรถไปตรวจสภาพก่อนซื้อได้", noLabel: "ไม่สะดวกให้นำรถไปตรวจ", weight: 1, hint: "เช่น เข้าศูนย์หรือร้านตรวจสภาพรถมือสอง" },
      { key: "warranty", label: "มีรับประกันหลังการขาย", noLabel: "ไม่มีรับประกัน", weight: 1 },
    ],
  },
];

export const CONDITION_ITEMS = CONDITION_GROUPS.flatMap((g) => g.items);
const ITEM_KEYS = new Set<string>(CONDITION_ITEMS.map((i) => i.key));
const TOTAL_WEIGHT = CONDITION_ITEMS.reduce((n, i) => n + i.weight, 0);

/** The headline items shown as chips on the car page and cards. */
export const KEY_ITEMS: ConditionKey[] = ["no_major_crash", "no_flood", "book_ready", "original_mileage"];

export const MAX_DOCS = 6;
export const NOTE_MAX = 1000;

export type Condition = {
  items: Partial<Record<ConditionKey, Answer>>;
  note?: string;
  /** Storage paths of service-book / receipt photos. */
  docs?: string[];
  /** Last service: odometer and month ("2026-10"). */
  service_km?: number;
  service_date?: string;
};

/**
 * Keeps only what the schema allows. `docPrefix` ("<uid>/<carId>/docs/") limits photos
 * to the seller's own folder for this car. Returns null when nothing is filled in.
 */
export function cleanCondition(raw: unknown, docPrefix?: string): Condition | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const items: Condition["items"] = {};
  if (r.items && typeof r.items === "object") {
    for (const [k, v] of Object.entries(r.items as Record<string, unknown>)) {
      if (ITEM_KEYS.has(k) && (v === "yes" || v === "no")) items[k as ConditionKey] = v;
    }
  }
  const note = typeof r.note === "string" ? r.note.trim().slice(0, NOTE_MAX) : "";
  const docs = Array.isArray(r.docs)
    ? [...new Set(r.docs.filter((d): d is string => typeof d === "string"))]
        .filter((d) => (docPrefix ? d.startsWith(docPrefix) && /^[\w/-]+\.jpg$/.test(d) : true))
        .slice(0, MAX_DOCS)
    : [];
  const km = Number(r.service_km);
  const serviceKm = Number.isInteger(km) && km > 0 && km < 2_000_000 ? km : undefined;
  const serviceDate =
    typeof r.service_date === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(r.service_date) ? r.service_date : undefined;

  const out: Condition = { items };
  if (note) out.note = note;
  if (docs.length) out.docs = docs;
  if (serviceKm) out.service_km = serviceKm;
  if (serviceDate) out.service_date = serviceDate;
  const empty = Object.keys(items).length === 0 && !note && !docs.length && !serviceKm && !serviceDate;
  return empty ? null : out;
}

export type ConditionSummary = {
  /** 0–100: share of the weighted checklist answered "yes". */
  score: number;
  /** Answered items (yes or no) out of all. */
  answered: number;
  total: number;
  level: { label: string; tone: "great" | "good" | "fair" | "check" };
  /** Enough answers to show a score (otherwise only the list). */
  scored: boolean;
};

export function summarize(c: Condition | null | undefined): ConditionSummary | null {
  if (!c) return null;
  const answers = c.items ?? {};
  let yes = 0;
  let answered = 0;
  for (const item of CONDITION_ITEMS) {
    const a = answers[item.key];
    if (a === "yes") yes += item.weight;
    if (a === "yes" || a === "no") answered++;
  }
  if (answered === 0 && !c.docs?.length && !c.note) return null;
  const score = Math.round((yes / TOTAL_WEIGHT) * 100);
  const level =
    score >= 85
      ? ({ label: "ข้อมูลดีมาก", tone: "great" } as const)
      : score >= 70
        ? ({ label: "ข้อมูลดี", tone: "good" } as const)
        : score >= 50
          ? ({ label: "พอใช้", tone: "fair" } as const)
          : ({ label: "ควรตรวจละเอียด", tone: "check" } as const);
  return {
    score,
    answered,
    total: CONDITION_ITEMS.length,
    level,
    // A score from 3 answers would flatter or punish: wait for most of the list.
    scored: answered >= Math.ceil(CONDITION_ITEMS.length * 0.6),
  };
}

/** "No crash, no flood": both declared. */
export const isClean = (c: Condition | null | undefined) =>
  c?.items?.no_major_crash === "yes" && c?.items?.no_flood === "yes";

const monthYear = new Intl.DateTimeFormat("th-TH", { month: "short", year: "numeric" });
/** "ต.ค. 2569" from "2026-10". */
export function serviceMonth(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return monthYear.format(new Date(Date.UTC(y, m - 1, 15)));
}
