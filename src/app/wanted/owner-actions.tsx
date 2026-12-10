"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ConfirmButton } from "@/components/dialog";
import type { WantedStatus } from "@/lib/wanted";
import { deleteWanted, setWantedStatus } from "./actions";

const btn = "btn rounded-full border-[1.5px] border-ln px-4 py-2 text-sm font-semibold text-tx hover:border-ac disabled:opacity-60";

/** Edit / found / close / reopen / delete, for the ad's owner. */
export function OwnerActions({ id, status, live }: { id: string; status: WantedStatus; live: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const set = (s: WantedStatus) =>
    start(async () => {
      setError(null);
      const r = await setWantedStatus(id, s);
      if (r.error) setError(r.error);
    });

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/wanted/${id}/edit`} className={btn}>
          แก้ไข
        </Link>
        {live ? (
          <>
            <button type="button" disabled={pending} onClick={() => set("found")} className={btn}>
              ✓ ได้รถแล้ว
            </button>
            <button type="button" disabled={pending} onClick={() => set("closed")} className={btn}>
              ปิดประกาศ
            </button>
          </>
        ) : (
          <button type="button" disabled={pending} onClick={() => set("open")} className={`${btn} border-ac`}>
            {status === "open" ? "ต่ออายุ 30 วัน" : "เปิดประกาศอีกครั้ง"}
          </button>
        )}
        <ConfirmButton
          title="ลบประกาศขอซื้อนี้?"
          body="ข้อเสนอที่ได้รับจะหายไปด้วย แต่แชทกับผู้ขายยังอยู่"
          confirmLabel="ลบ"
          onConfirm={() => start(() => deleteWanted(id))}
          disabled={pending}
          className="btn rounded-full px-4 py-2 text-sm font-semibold text-mu hover:text-red-600 disabled:opacity-60"
        >
          ลบ
        </ConfirmButton>
      </div>
      {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
