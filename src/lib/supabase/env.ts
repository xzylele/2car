export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Supabase's new "publishable" key (sb_publishable_...) replaces the legacy anon key.
export const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const CAR_IMAGES_BUCKET = "car-images";

export function carImageUrl(path: string) {
  // Paths starting with "/" are local files (demo images in public/mock).
  if (path.startsWith("/")) return path;
  return `${supabaseUrl}/storage/v1/object/public/${CAR_IMAGES_BUCKET}/${path}`;
}
