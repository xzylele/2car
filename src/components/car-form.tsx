"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  type Brand,
  type BodyType,
  type FuelType,
  type Transmission,
  bodyTypeLabel,
  fuelLabel,
  transmissionLabel,
} from "@/lib/cars";
import { resizeImage } from "@/lib/image-resize";
import { PriceHint } from "./price-hint";
import { PROVINCES } from "@/lib/provinces";
import { CAR_IMAGES_BUCKET, carImageUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/client";

const MAX_IMAGES = 20;
const MAX_FILE_MB = 20;

export type CarFormInitial = {
  id: string;
  brand_id: number;
  model: string;
  sub_model: string | null;
  year: number;
  price: number;
  mileage: number;
  transmission: Transmission;
  fuel: FuelType;
  body_type: BodyType;
  color: string | null;
  province: string;
  description: string | null;
  car_images: { id: string; storage_path: string; sort_order: number }[];
};

export type SellerProfile = {
  display_name: string | null;
  phone: string | null;
  line_id: string | null;
};

type Photo =
  | { kind: "existing"; key: string; id: string; path: string; url: string }
  | { kind: "new"; key: string; file: File; url: string };

const field =
  "mt-1 w-full rounded-xl border border-ln bg-card px-3.5 py-2.5 text-sm focus:border-ac focus:outline-none focus:ring-2 focus:ring-ac/25";
const labelCls = "block text-sm font-medium text-tx";
const years = Array.from({ length: 40 }, (_, i) => 2026 - i);

export function CarForm({
  userId,
  brands,
  profile,
  initial,
}: {
  userId: string;
  brands: Brand[];
  profile: SellerProfile;
  initial?: CarFormInitial;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>(() =>
    [...(initial?.car_images ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((img) => ({
        kind: "existing" as const,
        key: img.id,
        id: img.id,
        path: img.storage_path,
        url: carImageUrl(img.storage_path),
      })),
  );
  const [removed, setRemoved] = useState<{ id: string; path: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  // Free object URLs of new photos when the form unmounts.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(
    () => () => photosRef.current.forEach((p) => p.kind === "new" && URL.revokeObjectURL(p.url)),
    [],
  );

  function addFiles(files: FileList | null) {
    if (!files) return;
    setError("");
    const room = MAX_IMAGES - photos.length;
    const accepted: Photo[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        setError(`ไฟล์ ${file.name} ใหญ่เกิน ${MAX_FILE_MB} MB`);
        continue;
      }
      if (accepted.length >= room) {
        setError(`ใส่รูปได้สูงสุด ${MAX_IMAGES} รูป`);
        break;
      }
      accepted.push({ kind: "new", key: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
    }
    setPhotos((p) => [...p, ...accepted]);
    if (fileInput.current) fileInput.current.value = "";
  }

  function removePhoto(key: string) {
    const p = photos.find((x) => x.key === key);
    if (!p) return;
    if (p.kind === "existing") setRemoved((r) => [...r, { id: p.id, path: p.path }]);
    else URL.revokeObjectURL(p.url);
    setPhotos((list) => list.filter((x) => x.key !== key));
  }

  function move(index: number, to: number) {
    setPhotos((list) => {
      if (to < 0 || to >= list.length) return list;
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const phone = get("phone");
    const lineId = get("line_id");

    if (photos.length === 0) return setError("กรุณาใส่รูปรถอย่างน้อย 1 รูป");
    if (!phone && !lineId) return setError("กรุณาใส่เบอร์โทรหรือ LINE ID อย่างน้อย 1 อย่าง เพื่อให้ผู้ซื้อติดต่อได้");

    setBusy(true);
    setError("");
    const supabase = createClient();

    try {
      // 1) Seller contact lives on the profile.
      setProgress("กำลังบันทึกข้อมูลผู้ขาย...");
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ display_name: get("display_name").slice(0, 60) || null })
        .eq("id", userId);
      if (profileError) throw profileError;
      // Phone and LINE are private (0020_security_hardening.sql): public only while selling.
      const { error: contactError } = await supabase
        .from("profile_contacts")
        .upsert({ user_id: userId, phone: phone || null, line_id: lineId || null, updated_at: new Date().toISOString() });
      if (contactError) throw contactError;

      // 2) The car itself.
      setProgress("กำลังบันทึกข้อมูลรถ...");
      const car = {
        brand_id: Number(get("brand_id")),
        model: get("model"),
        sub_model: get("sub_model") || null,
        year: Number(get("year")),
        price: Number(get("price")),
        mileage: Number(get("mileage") || 0),
        transmission: get("transmission"),
        fuel: get("fuel"),
        body_type: get("body_type"),
        color: get("color") || null,
        province: get("province"),
        description: get("description") || null,
      };

      let carId = initial?.id;
      if (carId) {
        const { error } = await supabase.from("cars").update(car).eq("id", carId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("cars")
          .insert({ ...car, seller_id: userId, status: "active" })
          .select("id")
          .single();
        if (error) throw error;
        carId = data.id as string;
      }

      // 3) Photos removed while editing.
      if (removed.length > 0) {
        await supabase.storage.from(CAR_IMAGES_BUCKET).remove(removed.map((r) => r.path));
        const { error } = await supabase.from("car_images").delete().in("id", removed.map((r) => r.id));
        if (error) throw error;
      }

      // 4) Upload new photos, then save the order of every photo.
      const newRows: { car_id: string; storage_path: string; sort_order: number }[] = [];
      let uploaded = 0;
      const newCount = photos.filter((p) => p.kind === "new").length;
      for (const [order, p] of photos.entries()) {
        if (p.kind === "existing") {
          const { error } = await supabase.from("car_images").update({ sort_order: order }).eq("id", p.id);
          if (error) throw error;
          continue;
        }
        setProgress(`กำลังอัปโหลดรูป ${++uploaded}/${newCount}...`);
        let blob: Blob;
        try {
          blob = await resizeImage(p.file);
        } catch {
          throw new Error(`ไม่รองรับไฟล์รูป ${p.file.name} (ลองใช้ JPG หรือ PNG)`);
        }
        const path = `${userId}/${carId}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from(CAR_IMAGES_BUCKET)
          .upload(path, blob, { contentType: blob.type || "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        newRows.push({ car_id: carId!, storage_path: path, sort_order: order });
      }
      if (newRows.length > 0) {
        const { error } = await supabase.from("car_images").insert(newRows);
        if (error) throw error;
      }

      router.push(initial ? "/my/cars?saved=1" : `/cars/${carId}`);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : (err as { message?: string })?.message;
      setError(`บันทึกไม่สำเร็จ: ${message ?? "เกิดข้อผิดพลาด"}`);
      setBusy(false);
      setProgress("");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Photos */}
      <section className="rounded-2xl border border-ln bg-card p-5">
        <h2 className="font-semibold">รูปรถ</h2>
        <p className="mt-0.5 text-sm text-mu">
          รูปแรกจะเป็นรูปปก · สูงสุด {MAX_IMAGES} รูป · แนะนำ: ด้านหน้า ด้านข้าง ด้านหลัง ภายใน และเรือนไมล์
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((p, i) => (
            <div key={p.key} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-sf">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`รูปที่ ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 && (
                <span className="absolute left-1.5 top-1.5 rounded-md bg-ac px-1.5 py-0.5 text-xs font-medium text-on">
                  รูปปก
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-black/60 to-transparent p-1.5">
                <div className="flex gap-1">
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="เลื่อนไปซ้าย" className="rounded-md bg-bg/90 px-2 text-sm disabled:opacity-40">
                    ←
                  </button>
                  <button type="button" onClick={() => move(i, i + 1)} disabled={i === photos.length - 1} aria-label="เลื่อนไปขวา" className="rounded-md bg-bg/90 px-2 text-sm disabled:opacity-40">
                    →
                  </button>
                </div>
                <button type="button" onClick={() => removePhoto(p.key)} aria-label="ลบรูป" className="rounded-md bg-red-600 px-2 text-sm text-white">
                  ลบ
                </button>
              </div>
            </div>
          ))}
          {photos.length < MAX_IMAGES && (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex aspect-[4/3] flex-col items-center justify-center rounded-xl border-2 border-dashed border-ln text-sm text-mu hover:border-ac hover:text-ac2"
            >
              <span className="text-2xl leading-none">+</span>
              เพิ่มรูป
            </button>
          )}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => addFiles(e.target.files)}
        />
      </section>

      {/* Car details */}
      <section className="rounded-2xl border border-ln bg-card p-5">
        <h2 className="font-semibold">ข้อมูลรถ</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            ยี่ห้อ *
            <select name="brand_id" required defaultValue={initial?.brand_id ?? ""} className={field}>
              <option value="" disabled>เลือกยี่ห้อ</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            รุ่น *
            <input name="model" required maxLength={60} defaultValue={initial?.model} placeholder="เช่น Civic, Vios, D-Max" className={field} />
          </label>
          <label className={labelCls}>
            รุ่นย่อย
            <input name="sub_model" maxLength={80} defaultValue={initial?.sub_model ?? ""} placeholder="เช่น 1.5 Turbo RS" className={field} />
          </label>
          <label className={labelCls}>
            ปีรถ (ค.ศ.) *
            <select name="year" required defaultValue={initial?.year ?? ""} className={field}>
              <option value="" disabled>เลือกปี</option>
              {years.map((y) => (
                <option key={y} value={y}>{y} (พ.ศ. {y + 543})</option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            ราคา (บาท) *
            <input name="price" type="number" required min={1000} step={1000} inputMode="numeric" defaultValue={initial?.price} placeholder="เช่น 459000" className={field} />
            <PriceHint brands={brands} excludeId={initial?.id} />
          </label>
          <label className={labelCls}>
            เลขไมล์ (กม.) *
            <input name="mileage" type="number" required min={0} inputMode="numeric" defaultValue={initial?.mileage} placeholder="เช่น 85000" className={field} />
          </label>
          <label className={labelCls}>
            ระบบเกียร์ *
            <select name="transmission" required defaultValue={initial?.transmission ?? "auto"} className={field}>
              {Object.entries(transmissionLabel).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            เชื้อเพลิง *
            <select name="fuel" required defaultValue={initial?.fuel ?? "gasoline"} className={field}>
              {Object.entries(fuelLabel).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            ประเภทรถ *
            <select name="body_type" required defaultValue={initial?.body_type ?? "sedan"} className={field}>
              {Object.entries(bodyTypeLabel).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            สี
            <input name="color" maxLength={30} defaultValue={initial?.color ?? ""} placeholder="เช่น ขาว, เทา" className={field} />
          </label>
          <label className={labelCls}>
            จังหวัดที่ดูรถได้ *
            <select name="province" required defaultValue={initial?.province ?? ""} className={field}>
              <option value="" disabled>เลือกจังหวัด</option>
              {PROVINCES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <label className={`${labelCls} mt-4`}>
          รายละเอียดเพิ่มเติม
          <textarea
            name="description"
            rows={5}
            maxLength={3000}
            defaultValue={initial?.description ?? ""}
            placeholder="สภาพรถ ประวัติการเข้าศูนย์ อุบัติเหตุ ของแต่ง ประกัน ภาษี ฯลฯ"
            className={field}
          />
        </label>
      </section>

      {/* Contact */}
      <section className="rounded-2xl border border-ln bg-card p-5">
        <h2 className="font-semibold">ช่องทางติดต่อ</h2>
        <p className="mt-0.5 text-sm text-mu">แสดงในทุกประกาศของคุณ ใส่อย่างน้อย 1 ช่องทาง</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className={labelCls}>
            ชื่อที่แสดง
            <input name="display_name" maxLength={60} defaultValue={profile.display_name ?? ""} className={field} />
          </label>
          <label className={labelCls}>
            เบอร์โทร
            <input name="phone" type="tel" maxLength={20} inputMode="tel" defaultValue={profile.phone ?? ""} placeholder="08x-xxx-xxxx" className={field} />
          </label>
          <label className={labelCls}>
            LINE ID
            <input name="line_id" maxLength={40} defaultValue={profile.line_id ?? ""} placeholder="ไอดีไลน์ หรือ @ร้าน" className={field} />
          </label>
        </div>
      </section>

      {error && <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
        {progress && <p className="text-center text-sm text-mu sm:mr-auto">{progress}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-ac px-6 py-3 font-semibold text-on hover:brightness-105 disabled:opacity-60"
        >
          {busy ? "กำลังบันทึก..." : initial ? "บันทึกการแก้ไข" : "ลงประกาศ"}
        </button>
      </div>
    </form>
  );
}
