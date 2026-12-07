import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandListing, findBrand } from "@/components/brand-listing";
import { CarGridSkeleton } from "@/components/car-card";

export async function generateMetadata({ params }: PageProps<"/brands/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const brand = await findBrand(slug);
  if (!brand) return { title: "ไม่พบยี่ห้อ" };
  return {
    title: `รถมือสอง ${brand.name} ราคาถูก`,
    description: `รวมประกาศขายรถมือสอง ${brand.name} ทุกรุ่น ทุกปี เทียบราคา ดูรูป และติดต่อผู้ขายได้ทันที`,
    alternates: { canonical: `/brands/${brand.slug}` },
  };
}

export default function BrandPage({ params }: PageProps<"/brands/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><CarGridSkeleton /></div>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BrandListing brandSlug={slug} />;
}
