import Image from "next/image";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { CarGrid } from "@/components/car-card";
import { ChatIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { SellerRatingInline, SellerReviews } from "@/components/reviews";
import { SellerTrustList, VerifiedBadge } from "@/components/seller-trust";
import { type SellerProfile, listCars } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import { carImageUrl } from "@/lib/supabase/env";

const LIMIT = 48;

const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const mapsEmbed = (q: string) => `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`;

/**
 * A seller's public page: /sellers/<id>, or /shop/<slug> for a dealer with a shop.
 * With a shop it also shows the banner, about text, opening hours and a map.
 */
export async function SellerProfileView({ seller }: { seller: SellerProfile }) {
  const { cars, total } = await listCars({ sellerId: seller.id, sort: "latest" }, LIMIT);
  const name = seller.display_name ?? "ผู้ขาย";
  const lineHref = seller.line_id ? `https://line.me/ti/p/~${encodeURIComponent(seller.line_id)}` : null;
  const shop = !!seller.shop_slug;
  const address = seller.shop_address?.trim() || null;
  const hours = seller.shop_hours?.trim() || null;
  const about = seller.shop_about?.trim() || null;
  const pin = seller.shop_lat != null && seller.shop_lng != null ? `${seller.shop_lat},${seller.shop_lng}` : null;
  const mapQuery = pin ?? address;

  const contacts = (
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
          className="flex items-center gap-2 rounded-xl border border-ln bg-card px-4 py-2.5 font-medium hover:bg-sf"
        >
          <PhoneIcon /> โทร
        </a>
      )}
    </div>
  );

  return (
    <>
      <section className="overflow-hidden rounded-3xl border border-ln bg-card">
        {shop && (
          <div className="relative aspect-[3/1] w-full bg-sf sm:aspect-[4/1]">
            {seller.shop_banner_path ? (
              <Image
                src={carImageUrl(seller.shop_banner_path)}
                alt={`หน้าร้าน ${name}`}
                fill
                priority
                sizes="(min-width: 1152px) 1152px, 100vw"
                className="object-cover"
              />
            ) : (
              <div
                aria-hidden
                className="absolute inset-0 bg-[radial-gradient(circle_at_20%_120%,var(--ac)_0,transparent_55%),radial-gradient(circle_at_90%_-20%,var(--ac2)_0,transparent_50%)] opacity-60"
              />
            )}
          </div>
        )}
        <div className={`flex flex-col gap-5 p-6 sm:flex-row ${shop ? "pt-0 sm:items-start" : "sm:items-center"}`}>
          <div className={shop ? "relative -mt-12 w-fit shrink-0 rounded-full border-4 border-card" : "shrink-0"}>
            <Avatar path={seller.avatar_path} name={name} size={shop ? 96 : 72} />
          </div>
          <div className={`min-w-0 flex-1 ${shop ? "sm:pt-4" : ""}`}>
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
              {shop && <span className="font-medium text-tx">{SITE_URL.replace(/^https?:\/\//, "")}/shop/{seller.shop_slug}</span>}
            </p>
            <Suspense fallback={null}>
              <div className="mt-2 empty:hidden">
                <SellerRatingInline sellerId={seller.id} href="#reviews" />
              </div>
            </Suspense>
          </div>
          <div className={shop ? "sm:pt-4" : ""}>{contacts}</div>
        </div>
      </section>

      <div className={`mt-4 grid gap-4 ${shop && (about || hours || mapQuery) ? "lg:grid-cols-[1fr_22rem]" : ""}`}>
        {shop && (about || hours || mapQuery) && (
          <section className="rounded-3xl border border-ln bg-card p-6 lg:order-2" aria-label="ข้อมูลร้าน">
            {about && <p className="whitespace-pre-line text-sm leading-relaxed text-tx">{about}</p>}
            {(hours || address) && (
              <dl className={`space-y-3 text-sm ${about ? "mt-4 border-t border-ln pt-4" : ""}`}>
                {hours && (
                  <div>
                    <dt className="text-xs font-semibold text-mu">เวลาเปิดร้าน</dt>
                    <dd className="mt-0.5 whitespace-pre-line text-tx">{hours}</dd>
                  </div>
                )}
                {address && (
                  <div>
                    <dt className="text-xs font-semibold text-mu">ที่ตั้งร้าน</dt>
                    <dd className="mt-0.5 whitespace-pre-line text-tx">{address}</dd>
                  </div>
                )}
              </dl>
            )}
            {mapQuery && (
              <>
                <iframe
                  title={`แผนที่ ${name}`}
                  src={mapsEmbed(mapQuery)}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="mt-4 aspect-[4/3] w-full rounded-2xl border border-ln bg-sf"
                />
                <a
                  href={mapsSearch(mapQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-ac2 hover:underline dark:text-ac"
                >
                  <PinIcon className="size-4" /> นำทางด้วย Google Maps →
                </a>
              </>
            )}
          </section>
        )}
        <Suspense fallback={null}>
          <section className="h-fit rounded-3xl border border-ln bg-card px-6 pb-5 pt-2 lg:order-1">
            <SellerTrustList sellerId={seller.id} hasShop={shop} hideBadge />
          </section>
        </Suspense>
      </div>

      <h2 className="mb-4 mt-8 text-lg font-semibold">{shop ? "รถในร้าน" : "รถที่ลงขาย"}</h2>
      <CarGrid cars={cars} />

      <Suspense fallback={<div className="mt-8 h-40 animate-pulse rounded-2xl bg-sf" />}>
        <div className="mt-8">
          <SellerReviews sellerId={seller.id} sellerName={name} />
        </div>
      </Suspense>
    </>
  );
}
