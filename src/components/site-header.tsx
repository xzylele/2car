import Link from "next/link";
import { Suspense } from "react";
import { isDemoMode } from "@/lib/cars";
import { createClient } from "@/lib/supabase/server";
import { NAV_ITEMS } from "@/lib/nav";
import { AccountMenu, HeaderShell } from "./account-menu";
import { Avatar } from "./avatar";
import { HeartIcon, PlusIcon } from "./icons";
import { MainNav } from "./main-nav";
import { HideOn, MenuButton } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";
import { AccountSetter, MessagesLink, UnreadWatcher } from "./unread-watcher";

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
    <HeaderShell>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 lg:h-[68px]">
        <div className="flex items-center gap-8">
          <Logo />
          <MainNav />
        </div>
        <div className="flex items-center gap-2 text-sm">
          {isDemoMode ? (
            <AccountSetter account={null} />
          ) : (
            <Suspense fallback={<span className="size-9" />}>
              <AccountLinks />
            </Suspense>
          )}
          {/* On phones the theme switch lives in the menu sheet. */}
          <span className="hidden md:contents">
            <ThemeToggle />
          </span>
          <MenuButton />
          <Link
            href="/sell"
            className="btn ml-1 hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-ac py-2.5 pl-4 pr-5 font-semibold text-on shadow-[0_10px_24px_-12px_rgb(255_106_19/0.9)] lg:inline-flex"
          >
            <PlusIcon className="size-[18px]" />
            ลงขายรถฟรี
          </Link>
        </div>
      </div>
    </HeaderShell>
  );
}

const iconBtn =
  "btn inline-flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ln bg-card text-tx transition-colors hover:border-ac hover:text-ac2 dark:hover:text-ac";

async function AccountLinks() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return (
      <>
        <AccountSetter account={null} />
        <Link
          href="/login"
          className="whitespace-nowrap rounded-full border-[1.5px] border-ln px-4 py-2 font-semibold text-tx transition-colors hover:border-ac hover:text-ac2 dark:hover:text-ac"
        >
          เข้าสู่ระบบ
        </Link>
      </>
    );
  }
  const [{ data: profile }, unreadRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_unread_chats"),
  ]);
  const unread = typeof unreadRes.data === "number" ? unreadRes.data : 0;
  const name = profile?.display_name?.trim() || user.email || "?";
  const avatarPath = (profile?.avatar_path as string | null | undefined) ?? null;
  const account = { id: user.id, name, avatarPath, isAdmin: profile?.role === "admin" };

  return (
    <>
      <UnreadWatcher account={account} initialUnread={unread} />
      {/* Desktop: icon shortcuts + account dropdown */}
      <div className="hidden items-center gap-2 lg:flex">
        <Link href="/my/favorites" title="รถที่ชอบ" aria-label="รถที่ชอบ" className={iconBtn}>
          <HeartIcon className="size-5" />
        </Link>
        <MessagesLink initialUnread={unread} className={iconBtn} />
        <AccountMenu account={account} />
      </div>
      {/* Phones and tablets: the avatar goes to the profile; the rest is in the menu. */}
      <Link
        href="/my/profile"
        title={`${name} · แก้ไขโปรไฟล์`}
        aria-label="แก้ไขโปรไฟล์"
        className="btn rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-bg hover:ring-ac lg:hidden"
      >
        <Avatar path={avatarPath} name={name} size={36} />
      </Link>
    </>
  );
}

const BRANDS = [
  ["toyota", "Toyota"],
  ["honda", "Honda"],
  ["isuzu", "Isuzu"],
  ["mazda", "Mazda"],
  ["nissan", "Nissan"],
  ["mitsubishi", "Mitsubishi"],
];

const ACCOUNT_LINKS = [
  { href: "/my/cars", label: "ประกาศของฉัน" },
  { href: "/messages", label: "ข้อความ" },
  { href: "/my/appointments", label: "นัดหมาย" },
  { href: "/my/favorites", label: "รถที่ชอบ" },
  { href: "/my/searches", label: "การค้นหาที่บันทึก" },
  { href: "/my/wanted", label: "ประกาศขอซื้อ" },
  { href: "/my/reviews", label: "รีวิว" },
];

const LEGAL_LINKS = [
  { href: "/privacy", label: "นโยบายความเป็นส่วนตัว" },
  { href: "/terms", label: "ข้อตกลงการใช้งาน" },
  { href: "/contact", label: "ติดต่อเรา" },
];

const footLink = "-mx-2 inline-block rounded-lg px-2 py-1.5 transition-colors hover:bg-card hover:text-ac2 dark:hover:text-ac";

function FooterGroup({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h3 className="mb-1.5 text-sm font-semibold text-tx">{title}</h3>
      <ul className="text-sm text-mu">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={footLink}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-ln bg-sf pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      {/* Sell banner, pulled up over the footer's top edge (the home page has its own, /sell is the form) */}
      <HideOn paths={["/", "/sell*"]}>
        <div className="mx-auto -mt-12 max-w-6xl px-4">
          <div className="relative overflow-hidden rounded-[28px] bg-inv px-6 py-7 text-invtx shadow-[0_24px_60px_-30px_rgb(0_0_0/0.6)] sm:px-10 md:flex md:items-center md:justify-between md:gap-8">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-ac/25 blur-3xl" />
            <div className="relative">
              <p className="font-display text-2xl font-bold">
                มีรถอยากขาย? <span className="text-ac dark:text-white">ลงประกาศฟรี</span>
              </p>
              <p className="mt-1.5 text-sm opacity-75">ใส่รูปและรายละเอียดไม่กี่นาที ผู้ซื้อทักแชทหาคุณได้ทันที พร้อมราคาประเมินตลาดช่วยตั้งราคา</p>
            </div>
            <div className="relative mt-5 flex shrink-0 flex-wrap gap-2 md:mt-0">
              <Link
                href="/sell"
                className="btn inline-flex items-center gap-1.5 rounded-full bg-ac py-3 pl-5 pr-6 text-sm font-semibold text-on shadow-[0_10px_24px_-12px_rgb(255_106_19/0.9)] dark:bg-invtx dark:text-white dark:shadow-none"
              >
                <PlusIcon className="size-[18px]" /> ลงขายรถฟรี
              </Link>
              <Link
                href="/estimate"
                className="btn inline-flex items-center rounded-full border-[1.5px] border-current/25 px-5 py-3 text-sm font-semibold hover:border-ac dark:hover:border-current"
              >
                ประเมินราคารถ
              </Link>
            </div>
          </div>
        </div>
      </HideOn>
      <div className="mx-auto grid max-w-6xl gap-x-6 gap-y-8 px-4 py-10 grid-cols-2 md:grid-cols-[1.6fr_1fr_1fr_1fr] md:py-14">
        <div className="col-span-2 md:col-span-1">
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-mu">ตลาดรถมือสองออนไลน์ ค้นหาง่าย คุยกับผู้ขายตรง ลงประกาศฟรี</p>
          <p className="mt-5 flex max-w-xs gap-2 rounded-2xl border border-ln bg-card p-3 text-xs text-mu">
            <span aria-hidden>🛡️</span>
            <span>นัดดูรถในที่สาธารณะ ตรวจเล่มทะเบียนให้ตรงกับตัวรถ และอย่าโอนเงินมัดจำก่อนเห็นรถ</span>
          </p>
        </div>
        <FooterGroup title="เมนู" links={[...NAV_ITEMS, { href: "/wanted", label: "ประกาศขอซื้อ" }, { href: "/guides", label: "คู่มือรถมือสอง" }, { href: "/map", label: "แผนที่รถใกล้ฉัน" }]} />
        <FooterGroup
          title="ยี่ห้อยอดนิยม"
          links={BRANDS.map(([slug, name]) => ({ href: `/brands/${slug}`, label: `รถมือสอง ${name}` }))}
        />
        <FooterGroup title="บัญชีของฉัน" links={ACCOUNT_LINKS} />
      </div>
      <div className="border-t border-ln">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 text-xs text-mu">
          <p>© 2car · ตลาดรถมือสอง</p>
          <nav aria-label="นโยบายและการติดต่อ" className="order-last flex w-full flex-wrap gap-x-1 sm:order-none sm:w-auto">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="-ml-2 rounded-full px-2 py-1.5 transition-colors hover:bg-card hover:text-tx sm:ml-0">
                {l.label}
              </Link>
            ))}
          </nav>
          <a href="#" className="rounded-full px-3 py-1.5 font-medium transition-colors hover:bg-card hover:text-tx">
            กลับขึ้นด้านบน ↑
          </a>
        </div>
      </div>
    </footer>
  );
}
