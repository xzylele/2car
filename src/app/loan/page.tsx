import type { Metadata } from "next";
import Link from "next/link";
import { LoanCalculator } from "@/components/loan-calculator";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "คำนวณค่างวดรถมือสอง",
  description: "คำนวณเงินดาวน์ ดอกเบี้ย และค่างวดรถมือสองต่อเดือน เลือกระยะผ่อน 48–84 งวด รู้ยอดก่อนไปดูรถ",
  alternates: { canonical: "/loan" },
};

const tips = [
  {
    title: "ดาวน์มาก ผ่อนน้อย",
    text: "เงินดาวน์ 20–25% เป็นช่วงที่ไฟแนนซ์อนุมัติง่าย และช่วยลดดอกเบี้ยรวมได้มาก",
  },
  {
    title: "ดอกเบี้ยแบบคงที่",
    text: "สินเชื่อรถมือสองในไทยคิดดอกเบี้ยแบบ flat rate จากยอดจัด ตลอดสัญญาไม่ลดตามเงินต้น",
  },
  {
    title: "ค่างวดไม่ควรเกิน 30%",
    text: "ค่างวดรถรวมกับหนี้อื่นไม่ควรเกิน 30–40% ของรายได้ต่อเดือน เพื่อให้ผ่อนได้สบาย",
  },
];

export default function LoanPage() {
  return (
    <>
      <PageHeader eyebrow="เครื่องมือ" title="คำนวณค่างวดรถมือสอง">
        เลื่อนปรับราคารถ เงินดาวน์ และดอกเบี้ย เพื่อดูค่างวดต่อเดือนก่อนไปดูรถจริง
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <LoanCalculator price={500000} editablePrice />

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {tips.map((t, i) => (
            <div key={t.title} className="lift rounded-3xl border border-ln bg-card p-5">
              <span className="font-display text-3xl font-bold text-ac2 dark:text-ac">0{i + 1}</span>
              <h2 className="mt-2 font-semibold text-tx">{t.title}</h2>
              <p className="mt-1 text-sm text-mu">{t.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center gap-3 rounded-3xl border border-dashed border-ln p-8 text-center">
          <p className="text-lg font-semibold text-tx">รู้งบแล้ว ไปหารถที่ใช่กันเลย</p>
          <Link href="/cars" className="btn rounded-full bg-ac px-6 py-3 font-semibold text-on">
            ค้นหารถในงบ →
          </Link>
        </div>
      </div>
    </>
  );
}
