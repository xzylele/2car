import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { SearchIcon } from "@/components/icons";

export const metadata: Metadata = { title: "ไม่พบหน้านี้" };

const LINKS = [
  { href: "/cars", label: "ดูรถทั้งหมด", d: "M5 17h14M6 17l1.5-5.5A2 2 0 0 1 9.4 10h5.2a2 2 0 0 1 1.9 1.5L18 17M8 19.5v-1M16 19.5v-1" },
  { href: "/brands", label: "เลือกตามยี่ห้อ", d: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { href: "/estimate", label: "ประเมินราคารถ", d: "M4 19h16M7 16V10M12 16V6M17 16v-4" },
  { href: "/", label: "กลับหน้าแรก", d: "M4 11 12 4l8 7v9h-5v-6H9v6H4v-9Z" },
];

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-14rem)] max-w-3xl flex-col items-center justify-center px-5 py-12 text-center">
      {/* "4 (steering wheel) 4" */}
      <div aria-hidden className="fade-up flex items-center gap-1 font-display text-[104px] font-extrabold leading-none tracking-[-0.04em] text-tx sm:gap-2.5 sm:text-[168px]">
        <span>4</span>
        <svg viewBox="0 0 100 100" className="size-[92px] -rotate-[18deg] text-ac sm:size-[150px]" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round">
          <circle cx="50" cy="50" r="42" />
          <circle cx="50" cy="50" r="10" />
          <path d="M12 46c12-6 25-8 38-8s26 2 38 8M50 60v30" />
        </svg>
        <span>4</span>
      </div>

      <p className="fade-up mt-6 font-display text-xs font-bold tracking-[0.24em] text-ac2 sm:text-sm dark:text-ac">ERROR 404</p>
      <h1 className="fade-up mt-1.5 font-display text-3xl font-bold text-tx sm:text-[44px] sm:leading-tight">หลงทางแล้ว ไม่พบหน้านี้</h1>
      <p className="fade-up mt-3 max-w-md text-[15px] leading-relaxed text-mu sm:text-[17px]">
        ลิงก์อาจพิมพ์ผิด หรือประกาศนี้ถูกลบหรือขายไปแล้ว ลองค้นหารถคันอื่นที่ใกล้เคียงดู
      </p>

      <Form action="/cars" role="search" data-own-search className="fade-up mt-7 flex w-full max-w-xl gap-2 rounded-full border border-ln bg-sf p-1.5 focus-within:border-ac">
        <label className="flex min-w-0 flex-1 items-center gap-2.5 pl-3.5 text-mu">
          <SearchIcon className="size-5 shrink-0" />
          <input
            type="search"
            name="q"
            placeholder="ค้นหารุ่น เช่น Civic, Yaris"
            aria-label="ค้นหารุ่นรถ"
            className="min-w-0 flex-1 bg-transparent text-base text-tx outline-none placeholder:text-mu"
          />
        </label>
        <button type="submit" className="btn h-11 shrink-0 rounded-full bg-ac px-6 text-[15px] font-semibold text-on">
          ค้นหา
        </button>
      </Form>

      <nav aria-label="ไปที่หน้าอื่น" className="fade-up mt-4 grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-center">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex h-11 items-center justify-center gap-2 rounded-full border border-ln px-4 text-sm font-medium text-tx transition-colors hover:border-ac hover:text-ac2 dark:hover:text-ac"
          >
            <svg viewBox="0 0 24 24" className="size-[18px] shrink-0 text-ac2 dark:text-ac" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={l.d} />
            </svg>
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
