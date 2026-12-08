import Link from "next/link";
import { notFound } from "next/navigation";
import { CarGrid } from "@/components/car-card";
import { getBrandModels, getBrands, listCars } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import { findGuide, guideForModel, guideHref } from "@/lib/guides";

const LIMIT = 48;

export async function findBrand(slug: string) {
  return (await getBrands()).find((b) => b.slug === slug) ?? null;
}

// Shared body of /brands/[slug] and /brands/[slug]/[model].
export async function BrandListing({ brandSlug, modelSlug }: { brandSlug: string; modelSlug?: string }) {
  const brand = await findBrand(brandSlug);
  if (!brand) notFound();

  const [models, { cars, total }] = await Promise.all([
    getBrandModels(brand.slug),
    listCars({ brand: brand.slug, modelSlug, sort: "latest" }, LIMIT),
  ]);
  const model = modelSlug ? models.find((m) => m.slug === modelSlug) : undefined;
  if (modelSlug && !model) notFound();

  const heading = model ? `${brand.name} ${model.name}` : brand.name;
  const moreHref = `/cars?brand=${brand.slug}${model ? `&q=${encodeURIComponent(model.name)}` : ""}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <nav className="mb-3 text-sm text-mu" aria-label="breadcrumb">
        <Link href="/" className="hover:text-ac2">หน้าแรก</Link>
        <span className="mx-1.5">/</span>
        <Link href="/cars" className="hover:text-ac2">รถมือสอง</Link>
        <span className="mx-1.5">/</span>
        {model ? (
          <Link href={`/brands/${brand.slug}`} className="hover:text-ac2">{brand.name}</Link>
        ) : (
          <span>{brand.name}</span>
        )}
      </nav>

      <h1 className="text-2xl font-bold sm:text-3xl">รถมือสอง {heading}</h1>
      <p className="mt-1 text-mu">
        ประกาศขาย {heading} มือสอง {formatNumber(total)} คัน อัปเดตล่าสุด เลือกตามปี ราคา และจังหวัดใกล้คุณ
      </p>

      {(() => {
        const guide = model ? (guideForModel(brand.slug, model.name) ?? findGuide(brand.slug, model.slug)) : null;
        return guide ? (
          <Link
            href={guideHref(guide)}
            className="lift mt-5 flex items-center justify-between gap-3 rounded-2xl border border-ac/40 bg-ac/5 p-4"
          >
            <span>
              <span className="block font-semibold text-tx">คู่มือซื้อ {heading} มือสอง</span>
              <span className="block text-sm text-mu">ปีไหนน่าซื้อ ราคาแยกตามปี และเช็กลิสต์ก่อนซื้อ</span>
            </span>
            <span className="shrink-0 text-sm font-semibold text-ac2 dark:text-ac">อ่าน →</span>
          </Link>
        ) : null;
      })()}

      {!model && models.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {models.map((m) => (
            <Link
              key={m.slug}
              href={`/brands/${brand.slug}/${m.slug}`}
              className="rounded-full border border-ln bg-card px-3.5 py-1.5 text-sm hover:border-ac hover:text-ac2"
            >
              {m.name} <span className="text-mu">({m.count})</span>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-6">
        <CarGrid cars={cars} />
      </div>

      {total > LIMIT && (
        <div className="mt-8 text-center">
          <Link href={moreHref} className="rounded-xl border border-ln bg-card px-5 py-2.5 text-sm font-medium hover:bg-sf">
            ดูทั้งหมด {formatNumber(total)} คัน พร้อมตัวกรอง →
          </Link>
        </div>
      )}
    </div>
  );
}
