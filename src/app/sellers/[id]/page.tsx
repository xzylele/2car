import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CarGrid, CarGridSkeleton } from "@/components/car-card";
import { ChatIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { SellerRatingInline, SellerReviews } from "@/components/reviews";
import { SellerTrustList, VerifiedBadge } from "@/components/seller-trust";
import { getSeller, listCars } from "@/lib/cars";
import { formatNumber } from "@/lib/format";

const LIMIT = 48;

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
      <section className="flex flex-col gap-5 rounded-2xl border border-ln bg-card p-6 sm:flex-row sm:items-center">
        <Avatar path={seller.avatar_path} name={name} size={72} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-bold">{name}</h1>
            {seller.verified_at && <VerifiedBadge size="md" />}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mu">
            {seller.province && (
              <span className="flex items-center gap-1">
                <PinIcon className="size-4" /> {seller.province}
              </span>
            )}
            <span>ประกาศขาย {formatNumber(total)} คัน</span>
          </p>
          <Suspense fallback={null}>
            <div className="mt-2 empty:hidden">
              <SellerRatingInline sellerId={seller.id} href="#reviews" />
            </div>
          </Suspense>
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
              className="flex items-center gap-2 rounded-xl border border-ln px-4 py-2.5 font-medium hover:bg-sf"
            >
              <PhoneIcon /> โทร
            </a>
          )}
        </div>
      </section>

      <Suspense fallback={null}>
        <section className="mt-4 rounded-2xl border border-ln bg-card px-6 pb-5 pt-2">
          <SellerTrustList sellerId={seller.id} hideBadge />
        </section>
      </Suspense>

      <h2 className="mb-4 mt-8 text-lg font-semibold">รถที่ลงขาย</h2>
      <CarGrid cars={cars} />

      <Suspense fallback={<div className="mt-8 h-40 animate-pulse rounded-2xl bg-sf" />}>
        <div className="mt-8">
          <SellerReviews sellerId={seller.id} sellerName={name} />
        </div>
      </Suspense>
    </>
  );
}
