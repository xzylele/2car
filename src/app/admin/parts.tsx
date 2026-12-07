import Image from "next/image";
import Link from "next/link";
import { type CarStatus, statusLabel } from "@/lib/cars";
import { carImageUrl } from "@/lib/supabase/env";
import { hideCar } from "./actions";
import { ActionButton } from "./ui";

export const HIDE_REASONS = [
  "สงสัยว่าเป็นมิจฉาชีพ",
  "ข้อมูลรถไม่ตรงความจริง",
  "รถขายไปแล้ว",
  "ประกาศซ้ำ",
  "รูปหรือข้อความไม่เหมาะสม",
];

export type AdminCar = {
  id: string;
  model: string;
  sub_model: string | null;
  year: number;
  price: number;
  status: CarStatus;
  hidden_at: string | null;
  hidden_reason: string | null;
  created_at: string;
  seller_id: string;
  brands: { name: string } | null;
  car_images: { storage_path: string; sort_order: number }[];
  seller: { display_name: string | null; banned_at: string | null } | null;
};

export const ADMIN_CAR_SELECT =
  "id, model, sub_model, year, price, status, hidden_at, hidden_reason, created_at, seller_id, brands(name), car_images(storage_path, sort_order), seller:profiles!cars_seller_id_fkey(display_name, banned_at)";

export function adminCarTitle(c: AdminCar) {
  return [c.brands?.name, c.model, c.sub_model, c.year].filter(Boolean).join(" ");
}

export function CarThumb({ car }: { car: AdminCar }) {
  const cover = [...car.car_images].sort((a, b) => a.sort_order - b.sort_order)[0];
  return (
    <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-sf">
      {cover && <Image src={carImageUrl(cover.storage_path)} alt="" fill sizes="112px" className="object-cover" />}
    </div>
  );
}

export function CarBadges({ car }: { car: AdminCar }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge>{statusLabel[car.status]}</Badge>
      {car.hidden_at && <Badge tone="danger">ซ่อนอยู่ · {car.hidden_reason}</Badge>}
      {car.seller?.banned_at && <Badge tone="danger">ผู้ขายถูกระงับ</Badge>}
    </span>
  );
}

export function Badge({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "danger" | "accent" }) {
  const cls = {
    muted: "bg-sf text-tx",
    danger: "bg-red-500/10 text-red-700 dark:text-red-300",
    accent: "bg-ac text-on",
  }[tone];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}

export function SellerLink({ car }: { car: AdminCar }) {
  return (
    <Link href={`/admin/cars?seller=${car.seller_id}`} className="hover:text-ac2">
      {car.seller?.display_name ?? "ไม่ระบุชื่อ"}
    </Link>
  );
}

// Hide with a reason picked from a short list (shown to the seller on /my/cars).
export function HideCarForm({ carId }: { carId: string }) {
  return (
    <form action={hideCar.bind(null, carId)} className="flex items-center gap-1.5">
      <select
        name="reason"
        aria-label="เหตุผลที่ซ่อน"
        className="rounded-full border-[1.5px] border-ln bg-card px-3 py-1.5 text-xs text-tx focus:border-ac focus:outline-none"
      >
        {HIDE_REASONS.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      <ActionButton tone="danger">ซ่อนประกาศ</ActionButton>
    </form>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-ln bg-card p-10 text-center text-mu">{children}</div>
  );
}

export const dateTime = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" });
