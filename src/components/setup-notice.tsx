import { isDemoMode } from "@/lib/cars";

export function SetupNotice() {
  if (!isDemoMode) return null;
  return (
    <div className="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
      <strong>โหมดตัวอย่าง</strong> · รถที่แสดงเป็นข้อมูลจำลอง จะเปลี่ยนเป็นข้อมูลจริงเมื่อใส่ค่า Supabase ใน{" "}
      <code>.env.local</code>
    </div>
  );
}
