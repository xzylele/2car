"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { ScoreRing } from "@/components/score-ring";
import {
  type Answer,
  CONDITION_GROUPS,
  type Condition,
  type ConditionKey,
  MAX_DOCS,
  NOTE_MAX,
  summarize,
} from "@/lib/condition";
import { resizeImage } from "@/lib/image-resize";
import { createClient } from "@/lib/supabase/client";
import { CAR_IMAGES_BUCKET, carImageUrl } from "@/lib/supabase/env";
import { saveCondition } from "./actions";

const CHOICES: { value: Answer; label: string }[] = [
  { value: "yes", label: "ใช่" },
  { value: "no", label: "ไม่ใช่" },
  { value: "unknown", label: "ไม่ระบุ" },
];

const field =
  "mt-1.5 w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15";

export function ConditionForm({
  carId,
  userId,
  title,
  initial,
}: {
  carId: string;
  userId: string;
  title: string;
  initial: Condition | null;
}) {
  const [items, setItems] = useState<Condition["items"]>(initial?.items ?? {});
  const [note, setNote] = useState(initial?.note ?? "");
  const [serviceKm, setServiceKm] = useState(initial?.service_km ? String(initial.service_km) : "");
  const [serviceDate, setServiceDate] = useState(initial?.service_date ?? "");
  const [docs, setDocs] = useState<string[]>(initial?.docs ?? []);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const draft: Condition = {
    items,
    note,
    docs,
    service_km: Number(serviceKm) || undefined,
    service_date: serviceDate || undefined,
  };
  const summary = summarize(draft);

  function answer(key: ConditionKey, value: Answer) {
    setItems((prev) => {
      const next = { ...prev };
      if (value === "unknown") delete next[key];
      else next[key] = value;
      return next;
    });
    setMessage(null);
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])].slice(0, MAX_DOCS - docs.length);
    e.target.value = "";
    if (!files.length) return;
    setUploading(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const added: string[] = [];
      for (const file of files) {
        if (file.size > 15 * 1024 * 1024) continue;
        const blob = await resizeImage(file);
        const path = `${userId}/${carId}/docs/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from(CAR_IMAGES_BUCKET)
          .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        added.push(path);
      }
      setDocs((d) => [...d, ...added].slice(0, MAX_DOCS));
    } catch (err) {
      setMessage({
        ok: false,
        text: err instanceof Error && err.message === "unsupported" ? "เปิดไฟล์รูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG" : "อัปโหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง",
      });
    } finally {
      setUploading(false);
    }
  }

  function save() {
    setMessage(null);
    start(async () => {
      const res = await saveCondition(carId, draft);
      setMessage(res.ok ? { ok: true, text: "บันทึกแล้ว ผู้ซื้อเห็นรายงานนี้ในหน้ารถแล้ว" } : { ok: false, text: res.error });
    });
  }

  return (
    <div className="space-y-6 pb-28">
      <section className="flex items-center gap-5 rounded-3xl border border-ln bg-card p-5">
        <ScoreRing score={summary?.score ?? 0} label="คะแนนข้อมูลสภาพรถ" />
        <div className="min-w-0">
          <p className="truncate text-sm text-mu">{title}</p>
          <p className="mt-1 text-lg font-semibold text-tx">
            {summary?.scored ? summary.level.label : "ตอบให้ครบเพื่อแสดงคะแนน"}
          </p>
          <p className="mt-0.5 text-sm text-mu">
            ตอบแล้ว {summary?.answered ?? 0} / {CONDITION_GROUPS.flatMap((g) => g.items).length} ข้อ
            {summary && !summary.scored && " · ผู้ซื้อจะเห็นคะแนนเมื่อตอบอย่างน้อย 60%"}
          </p>
        </div>
      </section>

      {CONDITION_GROUPS.map((group) => (
        <section key={group.title} className="rounded-3xl border border-ln bg-card p-5">
          <h2 className="font-semibold text-tx">{group.title}</h2>
          <ul className="mt-3 divide-y divide-ln">
            {group.items.map((item) => {
              const current = items[item.key] ?? "unknown";
              return (
                <li key={item.key} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-tx">{item.label}</p>
                    {item.hint && <p className="text-xs text-mu">{item.hint}</p>}
                  </div>
                  <div role="radiogroup" aria-label={item.label} className="flex shrink-0 rounded-full bg-sf p-1">
                    {CHOICES.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        role="radio"
                        aria-checked={current === c.value}
                        onClick={() => answer(item.key, c.value)}
                        className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                          current === c.value
                            ? c.value === "yes"
                              ? "bg-emerald-700 font-semibold text-white"
                              : c.value === "no"
                                ? "bg-red-600 font-semibold text-white"
                                : "bg-card font-semibold text-tx shadow-sm"
                            : "text-mu hover:text-tx"
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section className="rounded-3xl border border-ln bg-card p-5">
        <h2 className="font-semibold text-tx">เช็กระยะล่าสุด</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-mu">
            เดือนที่เข้าเช็กระยะ
            <input type="month" value={serviceDate} onChange={(e) => setServiceDate(e.target.value)} className={field} />
          </label>
          <label className="block text-sm text-mu">
            เลขไมล์ตอนเช็กระยะ (กม.)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={serviceKm}
              onChange={(e) => setServiceKm(e.target.value.replace(/\D/g, ""))}
              placeholder="เช่น 80000"
              className={field}
            />
          </label>
        </div>

        <p className="mt-5 text-sm font-medium text-tx">รูปสมุดเช็กระยะ / ใบเสร็จศูนย์ (ไม่เกิน {MAX_DOCS} รูป)</p>
        <p className="text-xs text-mu">ปิดชื่อ ที่อยู่ และเลขทะเบียนก่อนถ่าย ถ้าไม่อยากให้คนอื่นเห็น</p>
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {docs.map((d) => (
            <li key={d} className="relative aspect-[3/4] overflow-hidden rounded-xl border border-ln bg-sf">
              <Image src={carImageUrl(d)} alt="รูปเอกสาร" fill sizes="120px" className="object-cover" />
              <button
                type="button"
                onClick={() => setDocs((list) => list.filter((x) => x !== d))}
                className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-xs text-white hover:bg-red-600"
                aria-label="เอารูปนี้ออก"
              >
                ✕
              </button>
            </li>
          ))}
          {docs.length < MAX_DOCS && (
            <li>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
                className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-dashed border-ln text-xs text-mu hover:border-ac hover:text-tx disabled:opacity-60"
              >
                <span className="text-xl">+</span>
                {uploading ? "กำลังอัปโหลด..." : "เพิ่มรูป"}
              </button>
            </li>
          )}
        </ul>
        <input ref={fileInput} type="file" accept="image/*" multiple onChange={onPick} className="hidden" />
      </section>

      <section className="rounded-3xl border border-ln bg-card p-5">
        <label className="block text-sm font-semibold text-tx">
          หมายเหตุเพิ่มเติม
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={4}
            maxLength={NOTE_MAX}
            placeholder="เช่น เปลี่ยนยางใหม่ 4 เส้นเมื่อ ส.ค. 69, มีรอยขีดข่วนเล็กน้อยที่กันชนหลัง"
            className={`${field} font-normal`}
          />
        </label>
        <p className="mt-1 text-right text-xs text-mu">
          {note.length} / {NOTE_MAX}
        </p>
      </section>

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-ln bg-card/95 px-4 py-3 backdrop-blur md:bottom-0">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={pending || uploading}
            className="btn rounded-full bg-ac px-6 py-2.5 text-sm font-semibold text-on disabled:opacity-60"
          >
            {pending ? "กำลังบันทึก..." : "บันทึกข้อมูลสภาพรถ"}
          </button>
          <Link href={`/cars/${carId}#condition`} className="text-sm text-ac2 hover:underline dark:text-ac">
            ดูในหน้ารถ →
          </Link>
          {message && (
            <p role="status" className={`text-sm ${message.ok ? "text-emerald-700 dark:text-emerald-300" : "text-red-600 dark:text-red-400"}`}>
              {message.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
