import type { Metadata } from "next";
import Link from "next/link";
import { RoadScene } from "@/components/road-scene";

export const metadata: Metadata = { title: "ไม่พบหน้านี้" };

const LINKS = [
  { href: "/cars", label: "ค้นหารถทั้งหมด", icon: "🔍" },
  { href: "/brands", label: "เลือกตามยี่ห้อ", icon: "🚗" },
  { href: "/estimate", label: "ประเมินราคารถ", icon: "💰" },
  { href: "/", label: "กลับหน้าแรก", icon: "🏠" },
];

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 text-center sm:py-16">
      <RoadScene variant="dead-end" />
      <p className="fade-up mt-4 font-display text-sm font-bold tracking-[0.3em] text-ac2 dark:text-ac">404</p>
      <h1 className="fade-up mt-1 font-display text-3xl font-bold text-tx sm:text-4xl">ทางตัน! ไม่พบหน้านี้</h1>
      <p className="fade-up mx-auto mt-3 max-w-md text-mu">
        ลิงก์อาจพิมพ์ผิด หรือประกาศนี้ถูกลบหรือขายไปแล้ว ลองค้นหารถคันอื่นที่ใกล้เคียงดูนะ
      </p>

      <form action="/cars" className="fade-up mx-auto mt-6 flex max-w-md gap-2" role="search">
        <input
          name="q"
          placeholder="ค้นหารุ่น เช่น Civic, Yaris"
          aria-label="ค้นหารุ่นรถ"
          className="min-w-0 flex-1 rounded-full border-[1.5px] border-ln bg-card px-4 py-2.5 text-sm text-tx focus:border-ac focus:outline-none"
        />
        <button type="submit" className="btn shrink-0 rounded-full bg-ac px-5 text-sm font-semibold text-on">
          ค้นหา
        </button>
      </form>

      <ul className="fade-up mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="lift flex h-full flex-col items-center gap-1 rounded-2xl border border-ln bg-card px-3 py-4 text-sm font-medium text-tx">
              <span className="text-xl" aria-hidden>
                {l.icon}
              </span>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
