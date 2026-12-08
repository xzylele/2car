"use client";

import "./globals.css";
import { RoadScene } from "@/components/road-scene";

// Shown only when the root layout itself fails, so it brings its own <html>, styles and theme.
const themeScript = `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="th" data-theme="light" suppressHydrationWarning>
      <head>
        <title>เกิดข้อผิดพลาด | 2car</title>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-screen items-center justify-center bg-bg px-4 text-tx">
        <div className="max-w-xl py-12 text-center">
          <RoadScene variant="breakdown" />
          <h1 className="mt-4 text-3xl font-bold">เครื่องดับกลางทาง!</h1>
          <p className="mx-auto mt-3 max-w-md text-mu">เว็บมีปัญหาชั่วคราว ลองใหม่อีกครั้งในอีกสักครู่</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => retry()} className="rounded-full bg-ac px-6 py-2.5 text-sm font-semibold text-on">
              ↻ ลองใหม่
            </button>
            {/* A plain link: a full reload rebuilds the layout that failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="rounded-full border-[1.5px] border-ln px-6 py-2.5 text-sm font-semibold text-tx">
              กลับหน้าแรก
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
