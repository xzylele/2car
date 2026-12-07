import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "ลบบัญชีแล้ว", robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <p className="text-5xl" aria-hidden>
        👋
      </p>
      <h1 className="mt-4 font-display text-2xl font-bold text-tx">ลบบัญชีเรียบร้อยแล้ว</h1>
      <p className="mt-2 text-mu">
        บัญชี ประกาศ รูปภาพ แชท และข้อมูลทั้งหมดของคุณถูกลบแล้ว ขอบคุณที่เคยใช้ 2car
      </p>
      <Link href="/" className="btn mt-6 inline-block rounded-full bg-ac px-6 py-2.5 text-sm font-semibold text-on">
        กลับหน้าแรก
      </Link>
    </div>
  );
}
