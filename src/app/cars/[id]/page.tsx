import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuctionSection } from "@/components/auction";
import { Avatar } from "@/components/avatar";
import { CarGallery } from "@/components/car-gallery";
import { CarGrid } from "@/components/car-card";
import { ChatButton } from "@/components/chat-button";
import { CompareButton } from "@/components/compare-button";
import { ContactLink } from "@/components/contact-link";
import { TrackView } from "@/components/recently-viewed";
import { FavoriteButton } from "@/components/favorite-button";
import { ShareButtons } from "@/components/share-buttons";
import { ChatIcon, PhoneIcon, ShieldIcon } from "@/components/icons";
import { ConditionReport } from "@/components/condition-report";
import { CostCalculator } from "@/components/cost-calculator";
import { LoanCalculator } from "@/components/loan-calculator";
import { MarketPriceBox } from "@/components/market-price";
import { ReportButton } from "@/components/report-button";
import { SellerRatingInline } from "@/components/reviews";
import { SellerTrustList } from "@/components/seller-trust";
import { getUser } from "@/lib/auth";
import {
  type CarWithSeller,
  bodyTypeLabel,
  carTitle,
  fuelLabel,
  getCar,
  incrementCarView,
  isDemoMode,
  listCars,
  priceDrop,
  sortedImages,
  statusLabel,
  transmissionLabel,
} from "@/lib/cars";
import { formatMileage, formatNumber, formatPrice } from "@/lib/format";
import { guideForModel, guideHref } from "@/lib/guides";
import { carPoint } from "@/lib/geo";
import { DistanceFromMe } from "@/components/distance-from-me";
import { SITE_URL, slugify } from "@/lib/site";
import { carImageUrl } from "@/lib/supabase/env";

export async function generateMetadata({ params }: PageProps<"/cars/[id]">): Promise<Metadata> {
  const { id } = await params;
  const car = await getCar(id);
  if (!car) return { title: "ไม่พบประกาศ" };
  const cover = sortedImages(car)[0];
  return {
    title: `${carTitle(car)} ราคา ${formatPrice(car.price)}`,
    description: `${carTitle(car)} ${formatMileage(car.mileage)} ${transmissionLabel[car.transmission]} ${car.province}`,
    alternates: { canonical: `/cars/${car.id}` },
    openGraph: {
      type: "website",
      images: cover ? [carImageUrl(cover.storage_path)] : undefined,
    },
    // Sold listings stay reachable but should drop out of search results.
    robots: car.status === "sold" || car.expired ? { index: false } : undefined,
  };
}

const SAFETY_TIPS = [
  "ดูรถคันจริงก่อนจ่ายเงินทุกครั้ง อย่าโอนเงินจองหรือมัดจำให้คนที่ยังไม่เคยเจอตัว",
  "ขอดูเล่มทะเบียน ชื่อผู้ครอบครองควรตรงกับผู้ขาย และเลขตัวถัง/เลขเครื่องตรงกับตัวรถ",
  "ถ้ารถยังติดไฟแนนซ์ ให้ไปปิดยอดและโอนเล่มที่ไฟแนนซ์พร้อมกัน",
  "นัดดูรถในที่สาธารณะตอนกลางวัน และพาช่างหรือคนที่รู้เรื่องรถไปด้วย",
  "ราคาถูกกว่าตลาดมากผิดปกติ หรือผู้ขายเร่งให้โอนเงิน ให้ระวังเป็นพิเศษ",
];

// schema.org Car + Offer, so search engines can show price and availability.
function jsonLd(car: CarWithSeller, images: string[]) {
  const absolute = (u: string) => (u.startsWith("/") ? `${SITE_URL}${u}` : u);
  const data = {
    "@context": "https://schema.org",
    "@type": "Car",
    name: carTitle(car),
    brand: { "@type": "Brand", name: car.brands.name },
    model: car.model,
    vehicleModelDate: String(car.year),
    mileageFromOdometer: { "@type": "QuantitativeValue", value: car.mileage, unitCode: "KMT" },
    vehicleTransmission: transmissionLabel[car.transmission],
    fuelType: fuelLabel[car.fuel],
    bodyType: bodyTypeLabel[car.body_type],
    color: car.color ?? undefined,
    itemCondition: "https://schema.org/UsedCondition",
    description: car.description ?? undefined,
    image: images.map(absolute),
    url: `${SITE_URL}/cars/${car.id}`,
    offers: {
      "@type": "Offer",
      price: car.price,
      priceCurrency: "THB",
      availability: car.status === "sold" || car.expired ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      areaServed: car.province,
    },
  };
  // Escape "<" so description text cannot close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default function CarDetailPage({ params }: PageProps<"/cars/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-6xl animate-pulse px-4 py-8" />}>
      <CarDetail params={params} />
    </Suspense>
  );
}

async function CarDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const car = await getCar(id);
  if (!car) notFound();


  const title = carTitle(car);
  const images = sortedImages(car).map((img) => carImageUrl(img.storage_path));
  const seller = car.profiles;
  const drop = priceDrop(car);
  const snap = {
    id: car.id,
    title: [car.brands.name, car.model, car.sub_model, car.year].filter(Boolean).join(" "),
    image: images[0] ?? null,
    price: car.price,
    year: car.year,
    mileage: car.mileage,
  };

  const specs: [string, string][] = [
    ["ยี่ห้อ", car.brands.name],
    ["รุ่น", [car.model, car.sub_model].filter(Boolean).join(" ")],
    ["ปี", String(car.year)],
    ["เลขไมล์", formatMileage(car.mileage)],
    ["เกียร์", transmissionLabel[car.transmission]],
    ["เชื้อเพลิง", fuelLabel[car.fuel]],
    ["ประเภท", bodyTypeLabel[car.body_type]],
    ["สี", car.color ?? "-"],
    ["จังหวัด", car.province],
  ];

  const guide = guideForModel(car.brands.slug, car.model);

  const lineHref = seller?.line_id
    ? `https://line.me/ti/p/~${encodeURIComponent(seller.line_id)}`
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-6 lg:pb-8">
      <nav className="mb-4 text-sm text-mu" aria-label="breadcrumb">
        <Link href="/" className="hover:text-ac2">หน้าแรก</Link>
        <span className="mx-1.5">/</span>
        <Link href="/cars" className="hover:text-ac2">ค้นหารถ</Link>
        <span className="mx-1.5">/</span>
        <Link href={`/brands/${car.brands.slug}`} className="hover:text-ac2">{car.brands.name}</Link>
        <span className="mx-1.5">/</span>
        <Link href={`/brands/${car.brands.slug}/${slugify(car.model)}`} className="hover:text-ac2">{car.model}</Link>
      </nav>

      <TrackView car={snap} />
      <Suspense fallback={null}>
        <CountView carId={car.id} sellerId={car.seller_id} />
      </Suspense>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(car, images) }}
      />

      {/* Mobile: sticky contact bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-ln bg-card p-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] lg:hidden">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-mu">{title}</p>
          <p className="text-lg font-bold text-ac2">{formatPrice(car.price)}</p>
        </div>
        <Suspense fallback={null}>
          <ChatButton carId={car.id} sellerId={car.seller_id} variant="icon" />
        </Suspense>
        {seller?.phone && (
          <ContactLink carId={car.id} kind="phone" href={`tel:${seller.phone}`} aria-label="โทรหาผู้ขาย" className="rounded-xl border border-ln p-3">
            <PhoneIcon />
          </ContactLink>
        )}
        {lineHref && (
          <ContactLink
            carId={car.id}
            kind="line"
            href={lineHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-xl bg-[#06C755] px-4 py-3 font-medium text-white"
          >
            <ChatIcon /> LINE
          </ContactLink>
        )}
      </div>

      {/* grid-cols-1 = minmax(0,1fr): without it the implicit column grows to the
          seller name's nowrap (truncate) width and the page scrolls sideways on phones. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:grid-rows-[auto_1fr]">
      <div className="lg:col-start-1">
        <CarGallery urls={images} alt={title} />
      </div>

      {/* Mobile: right after the photos, so name and price come first. Desktop: sticky right column. */}
      <aside className="space-y-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-fit lg:self-start">
        <div className="rounded-3xl border border-ln bg-card p-5">
          {car.status !== "active" && (
            <span className="mb-2 inline-block rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-[#1a1410]">
              {statusLabel[car.status]}
            </span>
          )}
          {car.expired && car.status !== "sold" && (
            <p className="mb-3 rounded-xl bg-sf px-3 py-2 text-sm text-tx">
              ประกาศนี้หมดอายุแล้ว รถอาจขายไปแล้ว ทักแชทถามผู้ขายก่อนนัดดูรถ
            </p>
          )}
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="mt-2 text-3xl font-bold text-ac2">{formatPrice(car.price)}</p>
          {drop > 0 && (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-mu line-through">{formatPrice(car.previous_price!)}</span>
              <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                ลดราคา ฿{formatNumber(drop)}
              </span>
            </p>
          )}
          <p className="mt-1 text-xs text-mu">เข้าชม {formatNumber(car.view_count)} ครั้ง</p>

          {!isDemoMode && (
            <Suspense fallback={null}>
              <AuctionSection carId={car.id} sellerId={car.seller_id} />
            </Suspense>
          )}

          <div className="mt-4 border-t border-ln pt-4">
            <p className="text-sm text-mu">ผู้ขาย</p>
            <Link
              href={seller?.shop_slug ? `/shop/${seller.shop_slug}` : `/sellers/${car.seller_id}`}
              className="group mt-1 flex items-center gap-3"
            >
              <Avatar path={seller?.avatar_path} name={seller?.display_name} size={44} />
              <span className="min-w-0">
                <span className="block truncate font-medium group-hover:text-ac2">
                  {seller?.display_name ?? "ไม่ระบุชื่อ"}
                </span>
                <span className="block text-xs text-ac2 group-hover:underline">
                  {seller?.shop_slug ? "ไปที่หน้าร้าน →" : "ดูรถทั้งหมดของผู้ขายนี้ →"}
                </span>
              </span>
            </Link>
            <Suspense fallback={null}>
              <div className="mt-2 empty:hidden">
                <SellerRatingInline sellerId={car.seller_id} href={`/sellers/${car.seller_id}#reviews`} />
              </div>
            </Suspense>
            <Suspense fallback={null}>
              <SellerTrustList sellerId={car.seller_id} hasShop={!!seller?.shop_slug} />
            </Suspense>
          </div>
          <div className="mt-3 grid gap-2">
            <Suspense fallback={<div className="h-11 rounded-xl bg-sf" />}>
              <ChatButton carId={car.id} sellerId={car.seller_id} />
            </Suspense>
            {lineHref && (
              <ContactLink
                carId={car.id}
                kind="line"
                href={lineHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-[#06C755] px-4 py-2.5 font-medium text-white hover:opacity-90"
              >
                <ChatIcon /> แชท LINE
              </ContactLink>
            )}
            {seller?.phone && (
              <ContactLink
                carId={car.id}
                kind="phone"
                href={`tel:${seller.phone}`}
                className="flex items-center justify-center gap-2 rounded-xl border border-ln px-4 py-2.5 font-medium hover:bg-sf"
              >
                <PhoneIcon /> โทร {seller.phone}
              </ContactLink>
            )}
            <FavoriteButton carId={car.id} variant="full" />
            <CompareButton car={snap} variant="full" />
          </div>
          <div className="mt-4 border-t border-ln pt-4">
            <ShareButtons title={title} />
          </div>
        </div>

        <LoanCalculator price={car.price} />
      </aside>

      <div className="space-y-6 lg:col-start-1">
        <section className="rounded-3xl border border-ln bg-card p-5">
          <h2 className="mb-3 font-semibold">ข้อมูลรถ</h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            {specs.map(([k, v]) => (
              <div key={k}>
                <dt className="text-mu">{k}</dt>
                <dd className="font-medium">
                  {v}
                  {k === "จังหวัด" && <DistanceFromMe at={carPoint(car.province, seller)} />}
                </dd>
              </div>
            ))}
          </dl>
          {guide && (
            <Link
              href={guideHref(guide)}
              className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-sf px-4 py-3 text-sm hover:bg-ac/10"
            >
              <span className="text-tx">
                📖 คู่มือซื้อ <b>{guide.brandName} {guide.name}</b> มือสอง: ปีไหนดี ต้องเช็กอะไร
              </span>
              <span className="shrink-0 font-semibold text-ac2 dark:text-ac">อ่าน →</span>
            </Link>
          )}
        </section>

        <Suspense fallback={null}>
          <CarCondition car={car} />
        </Suspense>

        {car.status !== "sold" && (
          <Suspense fallback={null}>
            <MarketPriceBox car={car} />
          </Suspense>
        )}

        {car.status !== "sold" && (
          <section id="cost" className="scroll-mt-24">
            <CostCalculator
              car={{ price: car.price, year: car.year, mileage: car.mileage, fuel: car.fuel, body_type: car.body_type }}
            />
          </section>
        )}

        {car.description && (
          <section className="rounded-3xl border border-ln bg-card p-5">
            <h2 className="mb-2 font-semibold">รายละเอียด</h2>
            <p className="whitespace-pre-line text-sm text-tx">{car.description}</p>
          </section>
        )}

        <section className="rounded-3xl border border-ln bg-sf p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShieldIcon className="size-5 text-ac2 dark:text-ac" /> ซื้อรถมือสองให้ปลอดภัย
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-tx">
            {SAFETY_TIPS.map((t) => (
              <li key={t} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-ac" />
                {t}
              </li>
            ))}
          </ul>
          {!isDemoMode && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ln pt-3 text-sm text-mu">
              เจอประกาศที่ดูผิดปกติ?
              <ReportButton carId={car.id} />
            </div>
          )}
        </section>
      </div>
      </div>

      <Suspense fallback={null}>
        <SimilarCars car={car} />
      </Suspense>
    </div>
  );
}

// The condition report; with none yet, only the seller sees an invitation to add one.
async function CarCondition({ car }: { car: CarWithSeller }) {
  const isOwner = isDemoMode ? false : (await getUser())?.id === car.seller_id;
  return (
    <ConditionReport carId={car.id} condition={car.condition} updatedAt={car.condition_updated_at} isOwner={isOwner} />
  );
}

// Counts a view unless the seller is looking at their own listing. Renders nothing.
async function CountView({ carId, sellerId }: { carId: string; sellerId: string }) {
  if (isDemoMode) return null;
  const user = await getUser();
  if (user?.id !== sellerId) void incrementCarView(carId);
  return null;
}

// Same body type in a ±30% price band; topped up with the same brand if that is not enough.
async function SimilarCars({ car }: { car: CarWithSeller }) {
  const LIMIT = 4;
  const { cars: byType } = await listCars(
    {
      body: car.body_type,
      minPrice: Math.round(car.price * 0.7),
      maxPrice: Math.round(car.price * 1.3),
      excludeId: car.id,
    },
    LIMIT,
  );
  let cars = byType;
  if (cars.length < LIMIT) {
    const { cars: byBrand } = await listCars({ brand: car.brands.slug, excludeId: car.id }, LIMIT);
    const seen = new Set(cars.map((c) => c.id));
    cars = [...cars, ...byBrand.filter((c) => !seen.has(c.id))].slice(0, LIMIT);
  }
  if (cars.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="mb-4 text-lg font-semibold">รถที่คล้ายกัน</h2>
      <CarGrid cars={cars} />
    </section>
  );
}
