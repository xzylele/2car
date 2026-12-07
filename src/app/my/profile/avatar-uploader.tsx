"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { resizeSquare } from "@/lib/image-resize";
import { createClient } from "@/lib/supabase/client";
import { CAR_IMAGES_BUCKET } from "@/lib/supabase/env";

// Lives inside the profile <form>, so every button here is type="button" and the file input has no name.
export function AvatarUploader({ userId, path, name }: { userId: string; path: string | null; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState(path);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(nextPath: string | null) {
    const supabase = createClient();
    const { error } = await supabase.from("profiles").update({ avatar_path: nextPath }).eq("id", userId);
    if (error) throw error;
    if (current && current !== nextPath) await supabase.storage.from(CAR_IMAGES_BUCKET).remove([current]);
    setCurrent(nextPath);
    router.refresh();
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return setError("ไฟล์ใหญ่เกิน 15 MB");
    setBusy(true);
    setError("");
    try {
      const blob = await resizeSquare(file);
      const newPath = `${userId}/avatar/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await createClient()
        .storage.from(CAR_IMAGES_BUCKET)
        .upload(newPath, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (upErr) throw upErr;
      await save(newPath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        msg === "unsupported"
          ? "เปิดไฟล์รูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG"
          : /avatar_path/.test(msg)
            ? "ยังไม่ได้รัน SQL 0003_avatars.sql ใน Supabase"
            : "อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง",
      );
    } finally {
      setBusy(false);
    }
  }

  async function onRemove() {
    setBusy(true);
    setError("");
    try {
      await save(null);
    } catch {
      setError("ลบรูปไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label="เปลี่ยนรูปโปรไฟล์"
        className="group relative rounded-full shadow-[0_16px_40px_-16px_rgb(255_106_19/0.9)] disabled:opacity-60"
      >
        <Avatar path={current} name={name} size={96} />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          {busy ? "กำลังอัปโหลด..." : "เปลี่ยนรูป"}
        </span>
        <span className="absolute bottom-0 right-0 flex size-8 items-center justify-center rounded-full border-2 border-card bg-inv text-invtx">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4" aria-hidden>
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        </span>
      </button>
      <input ref={input} type="file" accept="image/*" onChange={onPick} className="hidden" />
      <div className="mt-3 flex gap-3 text-xs font-semibold">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="text-ac2 hover:underline">
          {current ? "เปลี่ยนรูป" : "อัปโหลดรูป"}
        </button>
        {current && (
          <button type="button" onClick={onRemove} disabled={busy} className="text-mu hover:text-red-600">
            ลบรูป
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
