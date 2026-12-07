"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const schemaMissing = /schema cache|does not exist|PGRST205|42P01/i.test(error.message);

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-xl font-bold">โหลดข้อมูลไม่สำเร็จ</h1>
      {schemaMissing ? (
        <p className="mt-3 text-zinc-600">
          ยังไม่พบตารางในฐานข้อมูล — เปิด Supabase Dashboard › SQL Editor แล้วรันไฟล์{" "}
          <code className="rounded bg-zinc-100 px-1">supabase/migrations/0001_init.sql</code>
        </p>
      ) : (
        <p className="mt-3 text-zinc-600">เกิดข้อผิดพลาดชั่วคราว ลองใหม่อีกครั้ง</p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-xl bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700"
      >
        ลองใหม่
      </button>
    </div>
  );
}
