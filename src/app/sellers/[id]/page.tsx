import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CarGrid, CarGridSkeleton } from "@/components/car-card";
import { ChatIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { getSeller, listCars } from "@/lib/cars";
import { formatNumber } from "@/lib/format";

const LIMIT = 48;
const memberSince = new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric" });

export async function generateMetadata({ params }: PageProps<"/sellers/[id]">): Promise<Metadata> {
  const { id } = await params;
  const seller = await getSeller(id);
  if (!seller) return { title: "ไม่พบผู้ขาย" };
  const name = seller.display_name ?? "ผู้ขาย";
  return {
    title: `${name} — รถมือสองทั้งหมด`,
    description: `รวมรถมือสองที่ ${name} ลงขายบน 2car${seller.province ? ` จังหวัด${seller.province}` : ""}`,
    alternates: { canonical: `/sellers/${seller.id}` },
  };
}

export default function SellerPage({ params }: PageProps<"/sellers/[id]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Suspense fallback={<CarGridSkeleton />}>
        <Seller params={params} />
      </Suspense>
    </div>
  );
}

async function Seller({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const seller = await getSeller(id);
  if (!seller) notFound();

  const { cars, total } = await listCars({ sellerId: seller.id, sort: "latest" }, LIMIT);
  const name = seller.display_name ?? "ผู้ขาย";
  const lineHref = seller.line_id ? `https://line.me/ti/p/~${encodeURIComponent(seller.line_id)}` : null;

  return (
    <>
      <section className="flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-6 sm:flex-row sm:items-center">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-blue-100 text-2xl font-bold text-blue-700">
          {name.trim().charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">{name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-500">
            {seller.province && (
              <span className="flex items-center gap-1">
                <PinIcon className="size-4" /> {seller.province}
              </span>
            )}
            <span>สมาชิกตั้งแต่ {memberSince.format(new Date(seller.created_at))}</span>
            <span>ประกาศขาย {formatNumber(total)} คัน</span>
          </p>
        </div>
        <div className="flex gap-2">
          {lineHref && (
            <a
              href={lineHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-xl bg-[#06C755] px-4 py-2.5 font-medium text-white hover:opacity-90"
            >
              <ChatIcon /> LINE
            </a>
          )}
          {seller.phone && (
            <a
              href={`tel:${seller.phone}`}
              className="flex items-center gap-2 rounded-xl border border-zinc-300 px-4 py-2.5 font-medium hover:bg-zinc-50"
            >
              <PhoneIcon /> โทร
            </a>
          )}
        </div>
      </section>

      <h2 className="mb-4 mt-8 text-lg font-semibold">รถที่ลงขาย</h2>
      <CarGrid cars={cars} />
    </>
  );
}
