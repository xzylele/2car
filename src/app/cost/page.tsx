import type { Metadata } from "next";
import Link from "next/link";
import { CostCalculator } from "@/components/cost-calculator";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "คำนวณค่าใช้รถจริงต่อเดือน",
  description:
    "รู้ค่าใช้รถมือสองจริงต่อเดือน รวมค่างวด น้ำมันหรือค่าไฟ ประกัน ภาษี ซ่อมบำรุง และค่าเสื่อมราคา เทียบรถน้ำมัน ไฮบริด และ EV",
  alternates: { canonical: "/cost" },
};

const tips = [
  {
    title: "ค่าเสื่อมคือค่าใช้จ่ายที่มองไม่เห็น",
    text: "รถที่ราคาถูกลงเร็ว แม้ค่างวดเท่ากัน ตอนขายต่อจะได้เงินคืนน้อยกว่า โดยเฉพาะรถไฟฟ้าในตลาดมือสอง",
  },
  {
    title: "ขับเยอะ EV และไฮบริดคุ้ม",
    text: "ถ้าขับเกินเดือนละ 2,000 กม. ส่วนต่างค่าน้ำมันกับค่าไฟมักคุ้มกว่าค่าเสื่อมที่สูงกว่า ลองเลื่อนดู",
  },
  {
    title: "รถเก่า ค่าซ่อมเพิ่ม",
    text: "รถอายุเกิน 8 ปีหรือไมล์เกิน 150,000 กม. เผื่อค่าซ่อมบำรุงเพิ่มราว 30% แต่ประกันและค่าเสื่อมจะถูกลง",
  },
];

export default function CostPage() {
  return (
    <>
      <PageHeader eyebrow="เครื่องมือ" title="ค่าใช้รถจริงต่อเดือน">
        ไม่ใช่แค่ค่างวด รวมน้ำมัน ประกัน ภาษี ซ่อมบำรุง และมูลค่ารถที่หายไป เพื่อเทียบว่าคันไหนคุ้มกว่าจริงๆ
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <CostCalculator
          editable
          car={{ price: 500000, year: 2020, mileage: 80000, fuel: "gasoline", body_type: "sedan" }}
        />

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
          <p className="text-lg font-semibold text-tx">เทียบค่าใช้รถจริงของรถที่ประกาศขาย</p>
          <p className="max-w-md text-sm text-mu">ทุกหน้ารถมีเครื่องคำนวณนี้ และหน้าเปรียบเทียบจะบอกว่าคันไหนค่าใช้จ่ายต่อเดือนถูกที่สุด</p>
          <Link href="/cars" className="btn rounded-full bg-ac px-6 py-3 font-semibold text-on">
            ไปเลือกรถ →
          </Link>
        </div>
      </div>
    </>
  );
}
