import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HandIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { type BodyType, bodyTypeLabel } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import { PROVINCES } from "@/lib/provinces";
import { createClient } from "@/lib/supabase/server";
import { WANTED_SELECT, type WantedAd, matchCar } from "@/lib/wanted";
import { WantedCard } from "./wanted-card";

export const metadata: Metadata = {
  title: "ประกาศขอซื้อรถมือสอง",
  description:
    "คนที่กำลังหารถมือสอง บอกรุ่นและงบไว้ที่นี่ ผู้ขายและเต็นท์รถเสนอรถที่ตรงสเปกได้ทันทีผ่านแชท หรือลงประกาศขอซื้อเองฟรี",
  alternates: { canonical: "/wanted" },
};

const LIMIT = 60;

// Read after the request's data has loaded (react-hooks/purity forbids Date.now() in render).
const requestTime = () => Date.now();

export default function WantedPage({ searchParams }: PageProps<"/wanted">) {
  return (
    <>
      <PageHeader eyebrow="ขอซื้อ" title="ประกาศขอซื้อรถมือสอง">
        คนที่กำลังหารถบอกรุ่นและงบไว้ที่นี่ ถ้าคุณมีรถที่ตรง กดเสนอรถแล้วคุยกันต่อในแชทได้เลย
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-sf" />}>
          <Board searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

const field =
  "rounded-xl border-[1.5px] border-ln bg-card px-3 py-2 text-sm text-tx hover:border-ac/60 focus:border-ac focus:outline-none focus:ring-4 focus:ring-ac/15";

async function Board({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k])?.trim() || undefined;
  const body = ((b) => (b && b in bodyTypeLabel ? (b as BodyType) : undefined))(one("body"));
  const province = ((p) => (p && (PROVINCES as readonly string[]).includes(p) ? p : undefined))(one("province"));
  const mine = one("match") === "mine";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const nowIso = new Date(requestTime()).toISOString();

  let query = supabase
    .from("wanted_ads")
    .select(WANTED_SELECT)
    .eq("status", "open")
    .is("hidden_at", null)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (body) query = query.eq("body_type", body);
  // An ad without a province is open to any province.
  if (province) query = query.or(`province.is.null,province.eq."${province}"`);

  const [{ data, error }, myCars] = await Promise.all([
    query,
    user
      ? supabase
          .from("cars")
          .select("id, brand_id, model, sub_model, year, price, mileage, transmission, fuel, body_type, province, brands(slug)")
          .eq("seller_id", user.id)
          .in("status", ["active", "reserved"])
          .is("hidden_at", null)
          .gt("expires_at", nowIso)
          .then((r) => r.data ?? [])
      : Promise.resolve([]),
  ]);

  if (error) {
    return (
      <div className="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        ยังใช้งานไม่ได้: ต้องรันไฟล์ <code>supabase/migrations/0019_wanted.sql</code> ใน Supabase ก่อน
      </div>
    );
  }

  const ads = (data ?? []) as unknown as WantedAd[];
  type MyCar = Parameters<typeof matchCar>[1];
  const cars = myCars as unknown as MyCar[];
  const rows = ads
    .map((ad) => ({ ad, fits: ad.user_id === user?.id ? 0 : cars.filter((c) => matchCar(ad, c).ok).length }))
    .filter((r) => !mine || r.fits > 0);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap items-center gap-2" action="/wanted">
          <select name="body" defaultValue={body ?? ""} className={field} aria-label="ประเภทรถ">
            <option value="">ทุกประเภท</option>
            {Object.entries(bodyTypeLabel).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
          <select name="province" defaultValue={province ?? ""} className={field} aria-label="จังหวัด">
            <option value="">ทุกจังหวัด</option>
            {PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {cars.length > 0 && (
            <label className="flex items-center gap-2 rounded-xl border-[1.5px] border-ln bg-card px-3 py-2 text-sm text-tx">
              <input type="checkbox" name="match" value="mine" defaultChecked={mine} className="size-4 accent-[var(--ac)]" />
              ตรงกับรถของฉัน
            </label>
          )}
          <button type="submit" className="btn rounded-xl bg-inv px-4 py-2 text-sm font-semibold text-invtx">
            กรอง
          </button>
        </form>
        <Link href="/wanted/new" className="btn inline-flex items-center gap-2 rounded-full bg-ac px-5 py-2.5 text-sm font-semibold text-on">
          <HandIcon className="size-4" />
          ลงประกาศขอซื้อ
        </Link>
      </div>

      <p className="mt-5 text-sm text-mu">
        {formatNumber(rows.length)} ประกาศ{mine ? " ที่ตรงกับรถของคุณ" : ""}
      </p>

      {rows.length === 0 ? (
        <div className="mt-3 rounded-3xl border border-dashed border-ln bg-card p-10 text-center">
          <HandIcon className="mx-auto size-8 text-ac2 dark:text-ac" />
          <p className="mt-3 font-medium text-tx">{mine ? "ยังไม่มีประกาศที่ตรงกับรถของคุณ" : "ยังไม่มีประกาศขอซื้อตามเงื่อนไขนี้"}</p>
          <p className="mt-1 text-sm text-mu">กำลังหารถอยู่? ลงประกาศบอกรุ่นและงบ แล้วรอผู้ขายเสนอรถมาให้</p>
        </div>
      ) : (
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ ad, fits }) => (
            <li key={ad.id}>
              <WantedCard ad={ad} fits={fits} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
