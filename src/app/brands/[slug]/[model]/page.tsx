import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandListing, findBrand } from "@/components/brand-listing";
import { CarGridSkeleton } from "@/components/car-card";
import { getBrandModels } from "@/lib/cars";

export async function generateMetadata({ params }: PageProps<"/brands/[slug]/[model]">): Promise<Metadata> {
  const { slug, model: modelSlug } = await params;
  const brand = await findBrand(slug);
  const model = brand ? (await getBrandModels(brand.slug)).find((m) => m.slug === modelSlug) : undefined;
  if (!brand || !model) return { title: "ไม่พบรุ่นนี้" };
  const name = `${brand.name} ${model.name}`;
  return {
    title: `${name} มือสอง ราคาถูก`,
    description: `ประกาศขาย ${name} มือสอง ${model.count} คัน เทียบราคาแต่ละปี ดูเลขไมล์ รูปจริง และติดต่อผู้ขายได้ทันที`,
    alternates: { canonical: `/brands/${brand.slug}/${model.slug}` },
  };
}

export default function BrandModelPage({ params }: PageProps<"/brands/[slug]/[model]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><CarGridSkeleton /></div>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ slug: string; model: string }> }) {
  const { slug, model } = await params;
  return <BrandListing brandSlug={slug} modelSlug={model} />;
}
