import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { requireAdmin } from "@/lib/admin";
import { formatNumber } from "@/lib/format";
import { VerifiedBadge } from "@/components/seller-trust";
import { banUser, setSellerVerified, unbanUser } from "../actions";
import { Badge, Empty, dateTime } from "../parts";
import { ActionButton } from "../ui";

export const metadata: Metadata = { title: "ผู้ใช้" };

const FILTERS = [
  { value: "all", label: "ทั้งหมด" },
  { value: "verified", label: "ผู้ขายแนะนำ" },
  { value: "banned", label: "ถูกระงับ" },
];
const LIMIT = 100;

type UserRow = {
  id: string;
  display_name: string | null;
  contact: { phone: string | null; line_id: string | null } | null;
  province: string | null;
  role: "user" | "dealer" | "admin";
  banned_at: string | null;
  banned_reason: string | null;
  verified_at?: string | null;
  created_at: string;
  avatar_path?: string | null;
  cars: { count: number }[];
};

const roleLabel = { user: "สมาชิก", dealer: "เต็นท์รถ", admin: "แอดมิน" };

export default function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-tx">ผู้ใช้</h1>
      <p className="mt-1 text-mu">ระงับบัญชีจะซ่อนประกาศทั้งหมดของผู้ใช้นั้นและห้ามลงประกาศใหม่</p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-sf" />}>
        <UserList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function UserList({ searchParams }: { searchParams: PageProps<"/admin/users">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const filter = sp.filter === "banned" || sp.filter === "verified" ? sp.filter : "all";
  const { supabase, user: me } = await requireAdmin("/admin/users");

  let query = supabase
    .from("profiles")
    .select(
      "*, cars!cars_seller_id_fkey(count), contact:profile_contacts(phone, line_id)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (filter === "banned") query = query.not("banned_at", "is", null);
  if (filter === "verified") query = query.not("verified_at", "is", null);
  const safe = q.replace(/[,()*%\\]/g, " ").trim();
  if (safe) {
    // Phone and LINE live in profile_contacts (0020_security_hardening.sql): find those ids first.
    const { data: hits } = await supabase
      .from("profile_contacts")
      .select("user_id")
      .or(`phone.ilike.%${safe}%,line_id.ilike.%${safe}%`)
      .limit(200);
    const ids = (hits ?? []).map((h) => h.user_id as string);
    query = query.or(ids.length ? `display_name.ilike.%${safe}%,id.in.(${ids.join(",")})` : `display_name.ilike.%${safe}%`);
  }

  const { data, count, error } = await query;
  if (error) throw new Error(`Supabase ${error.code}: ${error.message}`);
  const users = (data ?? []) as unknown as UserRow[];

  const href = (f: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (f !== "all") p.set("filter", f);
    const s = p.toString();
    return s ? `/admin/users?${s}` : "/admin/users";
  };

  return (
    <>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <Link key={f.value} href={href(f.value)} className={`chip rounded-full px-4 py-1.5 text-sm font-semibold ${f.value === filter ? "on" : ""}`}>
              {f.label}
            </Link>
          ))}
        </div>
        <form action="/admin/users" className="flex gap-2">
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <input
            name="q"
            defaultValue={q}
            placeholder="ชื่อ เบอร์โทร หรือ LINE"
            aria-label="ค้นหาผู้ใช้"
            className="w-56 rounded-full border-[1.5px] border-ln bg-card px-4 py-2 text-sm text-tx focus:border-ac focus:outline-none"
          />
          <button type="submit" className="btn rounded-full bg-ac px-4 py-2 text-sm font-semibold text-on">
            ค้นหา
          </button>
        </form>
      </div>

      <p className="mt-4 text-sm text-mu">พบ {formatNumber(count ?? 0)} คน</p>

      <ul className="mt-3 space-y-3">
        {users.length === 0 && <Empty>ไม่พบผู้ใช้</Empty>}
        {users.map((u) => {
          const name = u.display_name ?? "ไม่ระบุชื่อ";
          const carCount = u.cars?.[0]?.count ?? 0;
          const canBan = u.id !== me.id && u.role !== "admin";
          return (
            <li key={u.id} className="flex flex-col gap-4 rounded-3xl border border-ln bg-card p-4 md:flex-row md:items-center">
              <Avatar
                path={u.avatar_path}
                name={name}
                size={48}
                className={u.banned_at ? "opacity-50 grayscale" : ""}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/sellers/${u.id}`} target="_blank" className="truncate font-semibold text-tx hover:text-ac2">
                    {name} ↗
                  </Link>
                  <Badge tone={u.role === "admin" ? "accent" : "muted"}>{roleLabel[u.role]}</Badge>
                  {u.id === me.id && <Badge>คุณ</Badge>}
                  {u.verified_at && <VerifiedBadge />}
                  {u.banned_at && <Badge tone="danger">ถูกระงับ · {u.banned_reason}</Badge>}
                </div>
                <p className="mt-0.5 text-sm text-mu">
                  {[u.province, u.contact?.phone, u.contact?.line_id && `LINE ${u.contact.line_id}`].filter(Boolean).join(" · ") || "ไม่มีข้อมูลติดต่อ"}
                </p>
                <p className="text-xs text-mu">
                  สมัครเมื่อ {dateTime.format(new Date(u.created_at))} ·{" "}
                  <Link href={`/admin/cars?seller=${u.id}`} className="hover:text-ac2">
                    {formatNumber(carCount)} ประกาศ
                  </Link>
                </p>
              </div>
              {!u.banned_at && (
                <form action={setSellerVerified.bind(null, u.id, !u.verified_at)}>
                  <ActionButton
                    tone={u.verified_at ? "default" : "accent"}
                    confirmText={
                      u.verified_at
                        ? `ถอดป้าย "ผู้ขายแนะนำ" ของ ${name}?`
                        : `ให้ป้าย "ผู้ขายแนะนำ" กับ ${name}? ป้ายจะแสดงบนประกาศทุกคันของผู้ขายนี้`
                    }
                  >
                    {u.verified_at ? "ถอดป้ายแนะนำ" : "✓ ให้ป้ายผู้ขายแนะนำ"}
                  </ActionButton>
                </form>
              )}
              {canBan && (
                <div className="flex items-center gap-2">
                  {u.banned_at ? (
                    <form action={unbanUser.bind(null, u.id)}>
                      <ActionButton tone="accent" confirmText={`ยกเลิกการระงับ ${name}? ประกาศที่ถูกซ่อนเพราะการระงับจะกลับมาแสดง`}>
                        ยกเลิกระงับ
                      </ActionButton>
                    </form>
                  ) : (
                    <form action={banUser.bind(null, u.id)} className="flex items-center gap-1.5">
                      <select
                        name="reason"
                        aria-label="เหตุผลที่ระงับ"
                        className="rounded-full border-[1.5px] border-ln bg-card px-3 py-1.5 text-xs text-tx focus:border-ac focus:outline-none"
                      >
                        <option>มิจฉาชีพ / หลอกลวงผู้ซื้อ</option>
                        <option>ลงประกาศเท็จซ้ำหลายครั้ง</option>
                        <option>สแปม</option>
                        <option>ละเมิดกฎการใช้งาน</option>
                      </select>
                      <ActionButton tone="danger" confirmText={`ระงับบัญชี ${name}? ประกาศทั้งหมดของผู้ใช้นี้จะถูกซ่อน`}>
                        ระงับบัญชี
                      </ActionButton>
                    </form>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
