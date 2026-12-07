"use client";

import Image from "next/image";
import { useState } from "react";

export function CarGallery({ urls, alt }: { urls: string[]; alt: string }) {
  const [active, setActive] = useState(0);

  if (urls.length === 0) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-zinc-100 text-zinc-400">
        ไม่มีรูป
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-zinc-100">
        <Image
          src={urls[active]}
          alt={`${alt} รูปที่ ${active + 1}`}
          fill
          priority
          sizes="(min-width: 1024px) 66vw, 100vw"
          className="object-cover"
        />
      </div>
      {urls.length > 1 && (
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
          {urls.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`ดูรูปที่ ${i + 1}`}
              className={`relative aspect-square overflow-hidden rounded-lg ring-2 ${
                i === active ? "ring-blue-600" : "ring-transparent"
              }`}
            >
              <Image src={url} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
