"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { deleteSavedSearch, markSearchSeen, saveSearch } from "@/app/my/searches/actions";
import { formatNumber } from "@/lib/format";
import { MAX_SAVED_SEARCHES } from "@/lib/saved-searches";
import { BellIcon } from "./icons";

export function SaveSearchButton({
  query,
  savedId,
  newCount,
}: {
  /** Canonical query string (no page/sort); empty means nothing is filtered. */
  query: string;
  savedId: string | null;
  /** Cars listed since the user last opened this saved search. */
  newCount: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  // Opening the results counts as "seen": the next visit only counts cars listed after now.
  useEffect(() => {
    if (savedId) void markSearchSeen(savedId);
  }, [savedId]);

  if (!query) return null;

  function onSave() {
    setMessage(null);
    start(async () => {
      const res = await saveSearch(query);
      if (res.ok) return;
      if (res.error === "login") router.push(`/login?next=${encodeURIComponent(`/cars?${query}`)}`);
      else if (res.error === "limit") setMessage(`บันทึกได้สูงสุด ${MAX_SAVED_SEARCHES} รายการ ลบรายการเก่าก่อนนะครับ`);
      else setMessage("บันทึกไม่สำเร็จ ลองอีกครั้ง");
    });
  }

  function onRemove() {
    if (!savedId) return;
    setMessage(null);
    start(() => deleteSavedSearch(savedId));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {savedId && newCount > 0 && (
        <span className="rounded-full bg-ac px-3 py-1 text-xs font-semibold text-on">
          ใหม่ {formatNumber(newCount)} คัน ตั้งแต่ครั้งก่อน
        </span>
      )}
      <button
        type="button"
        onClick={savedId ? onRemove : onSave}
        disabled={pending}
        aria-pressed={!!savedId}
        className="chip flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium disabled:opacity-60"
      >
        <BellIcon className="size-4" />
        {pending ? "กำลังบันทึก..." : savedId ? "ติดตามการค้นหานี้อยู่" : "บันทึกการค้นหานี้"}
      </button>
      {savedId && (
        <Link href="/my/searches" className="text-sm text-ac2 hover:underline dark:text-ac">
          ดูทั้งหมด
        </Link>
      )}
      {message && (
        <p role="alert" className="w-full text-sm text-red-600 dark:text-red-400">
          {message}
        </p>
      )}
    </div>
  );
}
