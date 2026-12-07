import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { isDemoMode } from "@/lib/cars";
import { createClient } from "@/lib/supabase/server";
import { NAV_ITEMS } from "@/lib/nav";
import { Avatar } from "./avatar";
import { MainNav } from "./main-nav";
import { MessagesLink } from "./messages-link";
import { ThemeToggle } from "./theme-toggle";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-tx">
      <span className="flex size-9 items-center justify-center rounded-xl bg-ac text-lg font-extrabold text-on shadow-[0_8px_20px_-8px_rgb(255_106_19/0.8)] transition-transform hover:-rotate-6">
        2
      </span>
      <span className="sr-only">2car</span>
      <span aria-hidden className="-ml-1 text-ac2">car</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-ln bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-6">
          <Logo />
          <MainNav />
        </div>
        <div className="flex items-center gap-1.5 text-sm">
          {!isDemoMode && (
            <Suspense fallback={<span className="w-16" />}>
              <AccountLinks />
            </Suspense>
          )}
          <ThemeToggle />
          <Link
            href="/sell"
            className="btn hidden whitespace-nowrap rounded-full bg-ac px-5 py-2.5 font-semibold text-on shadow-[0_10px_24px_-12px_rgb(255_106_19/0.9)] sm:inline-flex"
          >
            ลงขายรถฟรี
          </Link>
        </div>
      </div>
      <MainNav mobile />
    </header>
  );
}

const linkCls = "whitespace-nowrap rounded-full px-3 py-2 font-medium text-tx transition-colors hover:bg-sf hover:text-ac2";

async function AccountLinks() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return (
      <Link href="/login" className={linkCls}>
        เข้าสู่ระบบ
      </Link>
    );
  }
  const [{ data: profile }, unreadRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_unread_chats"),
  ]);
  const unread = typeof unreadRes.data === "number" ? unreadRes.data : 0;
  const name = profile?.display_name?.trim() || user.email || "?";

  return (
    <>
      {profile?.role === "admin" && (
        <Link
          href="/admin"
          className="whitespace-nowrap rounded-full bg-inv px-3 py-1.5 text-xs font-bold text-invtx transition-transform hover:-translate-y-0.5"
        >
          แอดมิน
        </Link>
      )}
      <Link href="/my/favorites" className={`${linkCls} hidden lg:block`}>
        รถที่ชอบ
      </Link>
      <MessagesLink me={user.id} initialUnread={unread} className={linkCls} />
      <Link href="/my/cars" className={`${linkCls} hidden sm:block`}>
        ประกาศของฉัน
      </Link>
      <Link
        href="/my/profile"
        title={`${name} · แก้ไขโปรไฟล์`}
        aria-label="แก้ไขโปรไฟล์"
        className="btn rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-bg hover:ring-ac"
      >
        <Avatar path={profile?.avatar_path as string | null | undefined} name={name} size={40} />
      </Link>
      <form action={signOut}>
        <button type="submit" className="whitespace-nowrap rounded-full px-3 py-2 text-mu transition-colors hover:bg-sf hover:text-tx">
          ออก
        </button>
      </form>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-ln bg-sf">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-mu">
            ตลาดรถมือสองออนไลน์ ค้นหาง่าย คุยกับผู้ขายตรง ลงประกาศฟรี
          </p>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-tx">เมนู</h3>
          <ul className="space-y-1.5 text-sm text-mu">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-ac2">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-tx">ยี่ห้อยอดนิยม</h3>
          <ul className="space-y-1.5 text-sm text-mu">
            {[
              ["toyota", "Toyota"],
              ["honda", "Honda"],
              ["isuzu", "Isuzu"],
              ["mazda", "Mazda"],
            ].map(([slug, name]) => (
              <li key={slug}>
                <Link href={`/brands/${slug}`} className="hover:text-ac2">
                  รถมือสอง {name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="border-t border-ln py-4 text-center text-xs text-mu">© 2car · ตลาดรถมือสอง</p>
    </footer>
  );
}
