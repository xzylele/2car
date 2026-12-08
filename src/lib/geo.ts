// ---------------------------------------------------------------------------
// Where cars are: listings only have a province, so a car's place is the centre of its
// province (the provincial town), or the pin a dealer set on their shop (0018_map.sql).
// Distances are straight-line ("~30 กม."), good enough to say what is near.
// ---------------------------------------------------------------------------

export type LatLng = { lat: number; lng: number };

/** Provincial towns, roughly. */
export const PROVINCE_CENTER: Record<string, LatLng> = {
  กรุงเทพมหานคร: { lat: 13.756, lng: 100.502 },
  กระบี่: { lat: 8.086, lng: 98.906 },
  กาญจนบุรี: { lat: 14.023, lng: 99.533 },
  กาฬสินธุ์: { lat: 16.432, lng: 103.506 },
  กำแพงเพชร: { lat: 16.483, lng: 99.523 },
  ขอนแก่น: { lat: 16.432, lng: 102.824 },
  จันทบุรี: { lat: 12.611, lng: 102.104 },
  ฉะเชิงเทรา: { lat: 13.69, lng: 101.078 },
  ชลบุรี: { lat: 13.361, lng: 100.985 },
  ชัยนาท: { lat: 15.185, lng: 100.125 },
  ชัยภูมิ: { lat: 15.807, lng: 102.032 },
  ชุมพร: { lat: 10.493, lng: 99.18 },
  เชียงราย: { lat: 19.911, lng: 99.841 },
  เชียงใหม่: { lat: 18.788, lng: 98.985 },
  ตรัง: { lat: 7.559, lng: 99.611 },
  ตราด: { lat: 12.243, lng: 102.518 },
  ตาก: { lat: 16.884, lng: 99.126 },
  นครนายก: { lat: 14.207, lng: 101.213 },
  นครปฐม: { lat: 13.82, lng: 100.062 },
  นครพนม: { lat: 17.392, lng: 104.77 },
  นครราชสีมา: { lat: 14.98, lng: 102.098 },
  นครศรีธรรมราช: { lat: 8.43, lng: 99.963 },
  นครสวรรค์: { lat: 15.705, lng: 100.137 },
  นนทบุรี: { lat: 13.862, lng: 100.514 },
  นราธิวาส: { lat: 6.426, lng: 101.825 },
  น่าน: { lat: 18.776, lng: 100.773 },
  บึงกาฬ: { lat: 18.361, lng: 103.647 },
  บุรีรัมย์: { lat: 14.993, lng: 103.103 },
  ปทุมธานี: { lat: 14.021, lng: 100.525 },
  ประจวบคีรีขันธ์: { lat: 11.812, lng: 99.797 },
  ปราจีนบุรี: { lat: 14.051, lng: 101.372 },
  ปัตตานี: { lat: 6.869, lng: 101.25 },
  พระนครศรีอยุธยา: { lat: 14.353, lng: 100.569 },
  พะเยา: { lat: 19.167, lng: 99.902 },
  พังงา: { lat: 8.45, lng: 98.526 },
  พัทลุง: { lat: 7.617, lng: 100.074 },
  พิจิตร: { lat: 16.443, lng: 100.349 },
  พิษณุโลก: { lat: 16.821, lng: 100.266 },
  เพชรบุรี: { lat: 13.111, lng: 99.939 },
  เพชรบูรณ์: { lat: 16.419, lng: 101.159 },
  แพร่: { lat: 18.145, lng: 100.14 },
  ภูเก็ต: { lat: 7.88, lng: 98.392 },
  มหาสารคาม: { lat: 16.185, lng: 103.301 },
  มุกดาหาร: { lat: 16.542, lng: 104.723 },
  แม่ฮ่องสอน: { lat: 19.302, lng: 97.965 },
  ยโสธร: { lat: 15.793, lng: 104.145 },
  ยะลา: { lat: 6.541, lng: 101.28 },
  ร้อยเอ็ด: { lat: 16.054, lng: 103.652 },
  ระนอง: { lat: 9.953, lng: 98.609 },
  ระยอง: { lat: 12.681, lng: 101.282 },
  ราชบุรี: { lat: 13.528, lng: 99.813 },
  ลพบุรี: { lat: 14.8, lng: 100.653 },
  ลำปาง: { lat: 18.289, lng: 99.491 },
  ลำพูน: { lat: 18.575, lng: 99.009 },
  เลย: { lat: 17.486, lng: 101.722 },
  ศรีสะเกษ: { lat: 15.119, lng: 104.322 },
  สกลนคร: { lat: 17.155, lng: 104.135 },
  สงขลา: { lat: 7.1, lng: 100.55 },
  สตูล: { lat: 6.624, lng: 100.067 },
  สมุทรปราการ: { lat: 13.599, lng: 100.6 },
  สมุทรสงคราม: { lat: 13.41, lng: 100.002 },
  สมุทรสาคร: { lat: 13.548, lng: 100.274 },
  สระแก้ว: { lat: 13.824, lng: 102.065 },
  สระบุรี: { lat: 14.529, lng: 100.91 },
  สิงห์บุรี: { lat: 14.894, lng: 100.397 },
  สุโขทัย: { lat: 17.006, lng: 99.826 },
  สุพรรณบุรี: { lat: 14.475, lng: 100.118 },
  สุราษฎร์ธานี: { lat: 9.138, lng: 99.322 },
  สุรินทร์: { lat: 14.882, lng: 103.494 },
  หนองคาย: { lat: 17.878, lng: 102.741 },
  หนองบัวลำภู: { lat: 17.204, lng: 102.426 },
  อ่างทอง: { lat: 14.59, lng: 100.455 },
  อำนาจเจริญ: { lat: 15.866, lng: 104.626 },
  อุดรธานี: { lat: 17.414, lng: 102.787 },
  อุตรดิตถ์: { lat: 17.62, lng: 100.099 },
  อุทัยธานี: { lat: 15.384, lng: 100.025 },
  อุบลราชธานี: { lat: 15.229, lng: 104.856 },
};

/** Radius choices for "ใกล้ฉัน", in km. */
export const WITHIN_KM = [10, 30, 50, 100, 200] as const;
export const DEFAULT_WITHIN = 50;

/** A province counts as near when its town is within the radius plus this (cars spread around it). */
const PROVINCE_SLACK_KM = 25;

/** Cookie with the visitor's rounded position ("13.76,100.50"), set by the "ใกล้ฉัน" button. */
export const LOCATION_COOKIE = "2car_loc";

export function distanceKm(a: LatLng, b: LatLng) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Inside Thailand, roughly: anything else is ignored. */
export function inThailand(p: LatLng) {
  return p.lat > 5 && p.lat < 21 && p.lng > 97 && p.lng < 106;
}

/** "13.76,100.50" → point, or null. */
export function parsePoint(raw: string | undefined | null): LatLng | null {
  const m = raw?.match(/^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const p = { lat: Number(m[1]), lng: Number(m[2]) };
  return inThailand(p) ? p : null;
}

/** Rounded to about a kilometre: enough for "near", not a home address. */
export const roundPoint = (p: LatLng): LatLng => ({ lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 });

/** Provinces close enough to have cars within `km` of `from`, nearest first (always at least one). */
export function provincesNear(from: LatLng, km: number) {
  const all = Object.entries(PROVINCE_CENTER)
    .map(([name, c]) => ({ name, km: distanceKm(from, c) }))
    .sort((a, b) => a.km - b.km);
  const near = all.filter((p) => p.km <= km + PROVINCE_SLACK_KM);
  return (near.length ? near : all.slice(0, 1)).map((p) => p.name);
}

/** Where a car is: the dealer's pin if any, else its province town. */
export function carPoint(
  province: string,
  shop?: Partial<LatLng> | { shop_lat?: number | null; shop_lng?: number | null } | null,
): LatLng | null {
  const s = shop as { lat?: number | null; lng?: number | null; shop_lat?: number | null; shop_lng?: number | null } | null;
  const lat = s?.lat ?? s?.shop_lat;
  const lng = s?.lng ?? s?.shop_lng;
  if (lat != null && lng != null) return { lat, lng };
  return PROVINCE_CENTER[province] ?? null;
}

/** "~12 กม." / "ในจังหวัดเดียวกัน" style label. */
export function distanceLabel(km: number) {
  if (km < 10) return "ไม่ถึง 10 กม.";
  return `~${Math.round(km / 5) * 5} กม.`;
}
