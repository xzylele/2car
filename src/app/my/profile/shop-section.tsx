"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { resizeImage } from "@/lib/image-resize";
import { createClient } from "@/lib/supabase/client";
import { CAR_IMAGES_BUCKET, carImageUrl } from "@/lib/supabase/env";
import { type ShopField, type ShopState, updateShop } from "./actions";
import { ShopPin } from "./shop-pin";

export type ShopValues = Record<ShopField, string>;

const field =
  "mt-1.5 w-full rounded-xl border-[1.5px] border-ln bg-card px-3.5 py-2.5 text-tx transition-colors hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15 aria-[invalid=true]:border-red-500";

const initialState: ShopState = { ok: false, message: "", errors: {} };

/** "หน้าร้าน": dealers get /shop/<slug> with a banner, about text, opening hours and a map. */
export function ShopSection({
  userId,
  siteHost,
  values: initialValues,
  bannerPath,
  pin,
  province,
}: {
  userId: string;
  /** e.g. 2carth.vercel.app, to show the full address. */
  siteHost: string;
  values: ShopValues;
  bannerPath: string | null;
  pin: { lat: number; lng: number } | null;
  province: string | null;
}) {
  const [state, formAction, pending] = useActionState(updateShop, initialState);
  const values = state.values ?? initialValues;
  const [slug, setSlug] = useState(initialValues.shop_slug);
  const saved = state.ok ? state.values?.shop_slug : initialValues.shop_slug;
  const err = state.errors;

  return (
    <section id="shop" className="mt-6 scroll-mt-24 rounded-3xl border border-ln bg-card p-5 sm:p-6 lg:ml-[304px]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-tx">หน้าร้าน (สำหรับเต็นท์รถ)</h2>
          <p className="mt-1 text-sm text-mu">
            ได้ลิงก์สั้นไว้แชร์ใน LINE / Facebook พร้อมแบนเนอร์ เวลาเปิด แผนที่ และป้าย &ldquo;เต็นท์รถ&rdquo;
          </p>
        </div>
        {saved && (
          <Link
            href={`/shop/${saved}`}
            className="btn rounded-full border-[1.5px] border-ln px-4 py-2 text-sm font-semibold text-tx hover:border-ac"
          >
            ดูหน้าร้าน →
          </Link>
        )}
      </div>

      <BannerUploader userId={userId} path={bannerPath} />

      <form action={formAction} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm text-mu sm:col-span-2">
          ชื่อลิงก์ร้าน
          <span className="mt-1.5 flex items-stretch overflow-hidden rounded-xl border-[1.5px] border-ln bg-card focus-within:border-ac focus-within:ring-4 focus-within:ring-ac/15">
            <span className="hidden items-center bg-sf px-3 text-sm text-mu sm:flex">{siteHost}/shop/</span>
            <input
              name="shop_slug"
              defaultValue={values.shop_slug}
              key={values.shop_slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="เช่น siam-auto"
              pattern="[a-zA-Z0-9][a-zA-Z0-9\-]{1,28}[a-zA-Z0-9]"
              maxLength={30}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={!!err.shop_slug}
              className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 lowercase text-tx focus:outline-none"
            />
          </span>
          <span className="mt-1 block text-xs">
            {err.shop_slug ? (
              <span className="text-red-600 dark:text-red-400">{err.shop_slug}</span>
            ) : slug ? (
              <>
                ลิงก์ร้าน: <b className="text-tx">{siteHost}/shop/{slug}</b>
              </>
            ) : (
              "ใช้ a-z 0-9 และ - ยาว 3–30 ตัว เว้นว่างไว้ถ้าไม่ต้องการหน้าร้าน"
            )}
          </span>
        </label>

        <label className="block text-sm text-mu sm:col-span-2">
          แนะนำร้าน
          <textarea
            name="shop_about"
            rows={4}
            maxLength={1000}
            defaultValue={values.shop_about}
            key={`about-${values.shop_about}`}
            placeholder="เช่น เต็นท์รถมือสองย่านบางนา คัดรถสภาพดี มีรับประกันเครื่องยนต์ 1 ปี ฟรีดาวน์"
            aria-invalid={!!err.shop_about}
            className={field}
          />
          {err.shop_about && <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{err.shop_about}</span>}
        </label>

        <label className="block text-sm text-mu">
          เวลาเปิดร้าน
          <textarea
            name="shop_hours"
            rows={2}
            maxLength={200}
            defaultValue={values.shop_hours}
            key={`hours-${values.shop_hours}`}
            placeholder="จันทร์–เสาร์ 9:00–18:00"
            aria-invalid={!!err.shop_hours}
            className={field}
          />
          {err.shop_hours && <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{err.shop_hours}</span>}
        </label>

        <label className="block text-sm text-mu">
          ที่อยู่ร้าน (ใช้แสดงแผนที่)
          <textarea
            name="shop_address"
            rows={2}
            maxLength={300}
            defaultValue={values.shop_address}
            key={`addr-${values.shop_address}`}
            placeholder="123 ถ.บางนา-ตราด กม.5 บางพลี สมุทรปราการ"
            aria-invalid={!!err.shop_address}
            className={field}
          />
          {err.shop_address && <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{err.shop_address}</span>}
        </label>

        <ShopPin initial={pin} province={province} />

        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button
            type="submit"
            disabled={pending}
            className="btn rounded-full bg-ac px-6 py-2.5 text-sm font-semibold text-on disabled:opacity-60"
          >
            {pending ? "กำลังบันทึก..." : "บันทึกหน้าร้าน"}
          </button>
          {state.message && (
            <p
              role="status"
              className={`text-sm ${state.ok ? "text-emerald-700 dark:text-emerald-300" : "text-red-600 dark:text-red-400"}`}
            >
              {state.message}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

/** Wide shop banner, stored like the avatar under <uid>/shop/ in the car-images bucket. */
function BannerUploader({ userId, path }: { userId: string; path: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState(path);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(nextPath: string | null) {
    const supabase = createClient();
    const { error } = await supabase.from("profiles").update({ shop_banner_path: nextPath }).eq("id", userId);
    if (error) throw error;
    if (current && current !== nextPath) await supabase.storage.from(CAR_IMAGES_BUCKET).remove([current]);
    setCurrent(nextPath);
    router.refresh();
  }

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await job();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        msg === "unsupported"
          ? "เปิดไฟล์รูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG"
          : /shop_banner_path/.test(msg)
            ? "ยังไม่ได้รัน SQL 0016_seller_tools.sql ใน Supabase"
            : "อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง",
      );
    } finally {
      setBusy(false);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return setError("ไฟล์ใหญ่เกิน 15 MB");
    void run(async () => {
      const blob = await resizeImage(file);
      const newPath = `${userId}/shop/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await createClient()
        .storage.from(CAR_IMAGES_BUCKET)
        .upload(newPath, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (upErr) throw upErr;
      await save(newPath);
    });
  }

  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="group relative block aspect-[4/1] w-full overflow-hidden rounded-2xl border-[1.5px] border-dashed border-ln bg-sf hover:border-ac disabled:opacity-60"
        aria-label={current ? "เปลี่ยนรูปแบนเนอร์ร้าน" : "อัปโหลดรูปแบนเนอร์ร้าน"}
      >
        {current ? (
          <>
            <Image src={carImageUrl(current)} alt="" fill sizes="(min-width: 1024px) 800px, 100vw" className="object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              {busy ? "กำลังอัปโหลด..." : "เปลี่ยนรูปแบนเนอร์"}
            </span>
          </>
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-sm text-mu">
            <span className="font-semibold text-tx">{busy ? "กำลังอัปโหลด..." : "+ รูปแบนเนอร์ร้าน"}</span>
            <span className="text-xs">แนะนำรูปแนวนอน เช่น หน้าร้านหรือรถหลายคันในเต็นท์</span>
          </span>
        )}
      </button>
      <input ref={input} type="file" accept="image/*" onChange={onPick} className="hidden" />
      {current && (
        <button
          type="button"
          onClick={() => void run(() => save(null))}
          disabled={busy}
          className="mt-2 text-xs font-semibold text-mu hover:text-red-600"
        >
          ลบรูปแบนเนอร์
        </button>
      )}
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
