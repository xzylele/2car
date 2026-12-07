import Link from "next/link";
import { notFound } from "next/navigation";
import { CarGrid } from "@/components/car-card";
import { getBrandModels, getBrands, listCars } from "@/lib/cars";
import { formatNumber } from "@/lib/format";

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
      <nav className="mb-3 text-sm text-zinc-500" aria-label="breadcrumb">
        <Link href="/" className="hover:text-blue-600">หน้าแรก</Link>
        <span className="mx-1.5">/</span>
        <Link href="/cars" className="hover:text-blue-600">รถมือสอง</Link>
        <span className="mx-1.5">/</span>
        {model ? (
          <Link href={`/brands/${brand.slug}`} className="hover:text-blue-600">{brand.name}</Link>
        ) : (
          <span>{brand.name}</span>
        )}
      </nav>

      <h1 className="text-2xl font-bold sm:text-3xl">รถมือสอง {heading}</h1>
      <p className="mt-1 text-zinc-600">
        ประกาศขาย {heading} มือสอง {formatNumber(total)} คัน อัปเดตล่าสุด เลือกตามปี ราคา และจังหวัดใกล้คุณ
      </p>

      {!model && models.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {models.map((m) => (
            <Link
              key={m.slug}
              href={`/brands/${brand.slug}/${m.slug}`}
              className="rounded-full border border-zinc-300 bg-white px-3.5 py-1.5 text-sm hover:border-blue-500 hover:text-blue-700"
            >
              {m.name} <span className="text-zinc-400">({m.count})</span>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-6">
        <CarGrid cars={cars} />
      </div>

      {total > LIMIT && (
        <div className="mt-8 text-center">
          <Link href={moreHref} className="rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium hover:bg-zinc-50">
            ดูทั้งหมด {formatNumber(total)} คัน พร้อมตัวกรอง →
          </Link>
        </div>
      )}
    </div>
  );
}
