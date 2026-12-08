import Image from "next/image";
import Link from "next/link";
import { ScoreRing } from "@/components/score-ring";
import { type Answer, CONDITION_GROUPS, type Condition, KEY_ITEMS, CONDITION_ITEMS, serviceMonth, summarize } from "@/lib/condition";
import { formatNumber } from "@/lib/format";
import { carImageUrl } from "@/lib/supabase/env";

const updated = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });

function Mark({ answer }: { answer: Answer | undefined }) {
  if (answer === "yes")
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-700 text-white" aria-label="ใช่">
        <svg viewBox="0 0 20 20" className="size-3" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden>
          <path d="m5 10.5 3.2 3L15 6.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  if (answer === "no")
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-red-600 text-white" aria-label="ไม่ใช่">
        <svg viewBox="0 0 20 20" className="size-3" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden>
          <path d="M10 5v6M10 14.5v.5" strokeLinecap="round" />
        </svg>
      </span>
    );
  return (
    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-sf text-xs text-mu" aria-label="ไม่ระบุ">
      –
    </span>
  );
}

/**
 * "สภาพรถ" on the car page: score, the headline answers, the full checklist and the
 * service-book photos. For the seller with no report yet, an invitation to fill it in.
 */
export function ConditionReport({
  carId,
  condition,
  updatedAt,
  isOwner,
}: {
  carId: string;
  condition: Condition | null | undefined;
  updatedAt: string | null | undefined;
  isOwner: boolean;
}) {
  const summary = summarize(condition);

  if (!condition || !summary) {
    if (!isOwner) return null;
    return (
      <section id="condition" className="scroll-mt-24 rounded-3xl border border-dashed border-ac/50 bg-card p-5">
        <h2 className="font-semibold text-tx">เพิ่มข้อมูลสภาพรถ</h2>
        <p className="mt-1 text-sm text-mu">
          บอกผู้ซื้อว่าไม่เคยชน ไม่เคยจมน้ำ เล่มพร้อมโอน พร้อมรูปสมุดเช็กระยะ ใช้เวลาไม่ถึง 2 นาที (เห็นเฉพาะคุณ)
        </p>
        <Link
          href={`/my/cars/${carId}/condition`}
          className="btn mt-3 inline-flex rounded-full bg-ac px-5 py-2 text-sm font-semibold text-on"
        >
          กรอกข้อมูลสภาพรถ →
        </Link>
      </section>
    );
  }

  const items = condition.items ?? {};
  const highlights = KEY_ITEMS.map((k) => CONDITION_ITEMS.find((i) => i.key === k)!).filter((i) => items[i.key]);

  return (
    <section id="condition" className="scroll-mt-24 rounded-3xl border border-ln bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-semibold text-tx">สภาพรถ</h2>
        {isOwner && (
          <Link href={`/my/cars/${carId}/condition`} className="text-sm text-ac2 hover:underline dark:text-ac">
            แก้ไข
          </Link>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
        {summary.scored && <ScoreRing score={summary.score} label="คะแนนข้อมูลสภาพรถ" />}
        <div className="min-w-0">
          {summary.scored && <p className="text-lg font-semibold text-tx">{summary.level.label}</p>}
          <p className="text-sm text-mu">
            ผู้ขายตอบ {summary.answered} จาก {summary.total} ข้อ
            {updatedAt && ` · อัปเดต ${updated.format(new Date(updatedAt))}`}
          </p>
          {highlights.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {highlights.map((i) => {
                const yes = items[i.key] === "yes";
                return (
                  <li
                    key={i.key}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      yes
                        ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                        : "bg-red-500/10 text-red-700 dark:text-red-300"
                    }`}
                  >
                    {yes ? `✓ ${i.label}` : `! ${i.noLabel}`}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <details className="group mt-4 rounded-2xl bg-sf p-4 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-tx">
          ดูรายการตรวจทั้งหมด
          <span className="text-mu transition-transform group-open:rotate-180" aria-hidden>
            ▾
          </span>
        </summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {CONDITION_GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="text-xs font-semibold text-mu">{g.title}</h3>
              <ul className="mt-1.5 space-y-1.5 text-sm">
                {g.items.map((i) => {
                  const a = items[i.key] === "unknown" ? undefined : items[i.key];
                  return (
                    <li key={i.key} className="flex items-center gap-2">
                      <Mark answer={a} />
                      <span className={a ? "text-tx" : "text-mu"}>
                        {a === "no" ? i.noLabel : i.label}
                        {!a && " (ไม่ระบุ)"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </details>

      {(condition.service_date || condition.service_km) && (
        <p className="mt-4 text-sm text-tx">
          <span className="text-mu">เช็กระยะล่าสุด: </span>
          {condition.service_date && serviceMonth(condition.service_date)}
          {condition.service_date && condition.service_km && " · "}
          {condition.service_km && `${formatNumber(condition.service_km)} กม.`}
        </p>
      )}

      {condition.docs && condition.docs.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-medium text-tx">สมุดเช็กระยะ / เอกสาร</p>
          <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {condition.docs.map((d, i) => (
              <li key={d} className="shrink-0">
                <a
                  href={carImageUrl(d)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative block h-28 w-20 overflow-hidden rounded-xl border border-ln bg-sf hover:border-ac"
                >
                  <Image src={carImageUrl(d)} alt={`เอกสารรูปที่ ${i + 1}`} fill sizes="80px" className="object-cover" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {condition.note && <p className="mt-4 whitespace-pre-line rounded-2xl border border-ln p-3 text-sm text-tx">{condition.note}</p>}

      <p className="mt-4 text-xs text-mu">
        ข้อมูลนี้ผู้ขายเป็นคนกรอกเอง ไม่ใช่ผลตรวจจาก 2car ควรดูรถจริงหรือพาไปตรวจสภาพก่อนซื้อ ถ้าพบว่าไม่ตรงความจริง
        กด &ldquo;รายงานประกาศ&rdquo; แล้วเลือก &ldquo;ข้อมูลรถไม่ตรงความจริง&rdquo;
      </p>
    </section>
  );
}
