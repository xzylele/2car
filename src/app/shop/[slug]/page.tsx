import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CarGridSkeleton } from "@/components/car-card";
import { SellerProfileView } from "@/components/seller-profile";
import { getShop } from "@/lib/cars";
import { carImageUrl } from "@/lib/supabase/env";

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const shop = await getShop(slug);
  if (!shop) return { title: "ไม่พบร้าน" };
  const name = shop.display_name ?? "เต็นท์รถ";
  const description =
    shop.shop_about?.trim().slice(0, 150) ||
    `เต็นท์รถมือสอง ${name}${shop.province ? ` จังหวัด${shop.province}` : ""} ดูรถทั้งหมดในร้านบน 2car`;
  return {
    title: `${name} — เต็นท์รถมือสอง`,
    description,
    alternates: { canonical: `/shop/${slug}` },
    openGraph: shop.shop_banner_path ? { images: [carImageUrl(shop.shop_banner_path)] } : undefined,
  };
}

export default function ShopPage({ params }: PageProps<"/shop/[slug]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Suspense fallback={<CarGridSkeleton />}>
        <Shop params={params} />
      </Suspense>
    </div>
  );
}

async function Shop({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await getShop(slug.toLowerCase());
  if (!shop) notFound();
  return <SellerProfileView seller={shop} />;
}
