// Public base URL of the site (set NEXT_PUBLIC_SITE_URL in production, e.g. https://2car.co.th).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const SITE_NAME = "2car";

/** Last update of /privacy and /terms (Thai date). */
export const LEGAL_UPDATED = "7 ธันวาคม 2569";

// "D-Max" -> "d-max", "Yaris Ativ" -> "yaris-ativ"
export function slugify(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9฀-๿]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
