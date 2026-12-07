"use client";

import { useState } from "react";

// Share via the phone's share sheet when available, plus LINE / Facebook / copy link.
export function ShareButtons({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const url = () => window.location.href.split("?")[0];
  const open = (href: string) => window.open(href, "_blank", "noopener,noreferrer,width=600,height=600");

  async function nativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url: url() });
        return;
      } catch {
        // user cancelled: fall through to nothing
        return;
      }
    }
    await copy();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("คัดลอกลิงก์นี้", url());
    }
  }

  const btn =
    "flex flex-1 items-center justify-center rounded-xl border border-zinc-300 px-2 py-2 text-sm font-medium hover:bg-zinc-50";

  return (
    <div>
      <p className="mb-2 text-sm text-zinc-500">แชร์ประกาศนี้</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => open(`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url())}`)}
          className={`${btn} text-[#06C755]`}
        >
          LINE
        </button>
        <button
          type="button"
          onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)}
          className={`${btn} text-[#1877F2]`}
        >
          Facebook
        </button>
        <button type="button" onClick={copy} className={btn}>
          {copied ? "คัดลอกแล้ว ✓" : "คัดลอกลิงก์"}
        </button>
        <button type="button" onClick={nativeShare} className={`${btn} sm:hidden`} aria-label="แชร์ไปแอปอื่น">
          ⋯
        </button>
      </div>
    </div>
  );
}
