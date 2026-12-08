import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CarGridSkeleton } from "@/components/car-card";
import { SellerProfileView } from "@/components/seller-profile";
import { getSeller } from "@/lib/cars";

export async function generateMetadata({ params }: PageProps<"/sellers/[id]">): Promise<Metadata> {
  const { id } = await params;
  const seller = await getSeller(id);
  if (!seller) return { title: "ไม่พบผู้ขาย" };
  const name = seller.display_name ?? "ผู้ขาย";
  return {
    title: `${name} — รถมือสองทั้งหมด`,
    description: `รวมรถมือสองที่ ${name} ลงขายบน 2car${seller.province ? ` จังหวัด${seller.province}` : ""}`,
    // A dealer's shop page is the main address for the same content.
    alternates: { canonical: seller.shop_slug ? `/shop/${seller.shop_slug}` : `/sellers/${seller.id}` },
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
  return <SellerProfileView seller={seller} />;
}
