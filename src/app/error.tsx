"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RoadScene } from "@/components/road-scene";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const err = error instanceof globalThis.Error ? (error as Error & { digest?: string }) : null;
  // A missing table usually means a migration has not been run yet (shows in development only:
  // production hides server error messages).
  const schemaMissing = /schema cache|does not exist|PGRST205|42P01/i.test(err?.message ?? "");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 py-12 text-center sm:py-16">
      <RoadScene variant="breakdown" />
      <h1 className="fade-up mt-4 font-display text-3xl font-bold text-tx">เครื่องดับกลางทาง!</h1>
      {schemaMissing ? (
        <p className="fade-up mt-3 text-mu">
          ยังไม่พบตารางในฐานข้อมูล — เปิด Supabase Dashboard › SQL Editor แล้วรันไฟล์ migration ที่ยังไม่ได้รันใน{" "}
          <code className="rounded bg-sf px-1">supabase/migrations/</code>
        </p>
      ) : (
        <p className="fade-up mx-auto mt-3 max-w-md text-mu">
          หน้านี้โหลดไม่สำเร็จ อาจเป็นปัญหาชั่วคราว ลองใหม่อีกครั้ง ถ้ายังไม่ได้ แจ้งทีมงานได้เลย
        </p>
      )}
      <div className="fade-up mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => retry()} className="btn rounded-full bg-ac px-6 py-2.5 text-sm font-semibold text-on">
          ↻ ลองใหม่
        </button>
        <Link href="/" className="btn rounded-full border-[1.5px] border-ln px-6 py-2.5 text-sm font-semibold text-tx hover:border-ac">
          กลับหน้าแรก
        </Link>
        <Link
          href="/contact?topic=problem"
          className="rounded-full px-4 py-2.5 text-sm font-medium text-mu hover:text-tx"
        >
          แจ้งปัญหา
        </Link>
      </div>
      {err?.digest && <p className="mt-6 text-xs text-mu">รหัสอ้างอิง: {err.digest}</p>}
    </div>
  );
}
