import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { getShopSlugs, getSitemapData } from "@/lib/cars";
import { GUIDES, guideHref } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");

  const [{ brands, models, cars }, shops] = await Promise.all([getSitemapData(), getShopSlugs()]);

  return [
    { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/cars`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/brands`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/loan`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/cost`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/guides`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/map`, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/wanted`, changeFrequency: "daily", priority: 0.6 },
    ...GUIDES.map((g) => ({ url: `${SITE_URL}${guideHref(g)}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    { url: `${SITE_URL}/estimate`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/contact`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.2 },
    ...brands.map((b) => ({
      url: `${SITE_URL}/brands/${b}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...models.map((m) => ({
      url: `${SITE_URL}/brands/${m.brand}/${m.model}`,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...shops.map((slug) => ({
      url: `${SITE_URL}/shop/${slug}`,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
    ...[...new Set(cars.map((c) => c.seller))].map((id) => ({
      url: `${SITE_URL}/sellers/${id}`,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
    ...cars.map((c) => ({
      url: `${SITE_URL}/cars/${c.id}`,
      lastModified: c.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
