import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { isDemoMode } from "@/lib/cars";
import { createClient } from "@/lib/supabase/server";
import { AccountMenu, HeaderShell } from "./account-menu";
import { Avatar } from "./avatar";
import { HeartIcon, PlusIcon, SearchIcon } from "./icons";
import { MainNav } from "./main-nav";
import { HideOn, MenuButton } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";
import { AccountSetter, MessagesLink, NotificationsLink, UnreadWatcher } from "./unread-watcher";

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

const iconBtn =
  "btn inline-flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ln bg-card text-tx transition-colors hover:border-ac hover:text-ac2 dark:hover:text-ac";

export function SiteHeader() {
  return (
    <>
      <HeaderShell>
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 lg:h-[68px]">
          <div className="flex items-center gap-5">
            <Logo />
            <MainNav />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link href="/cars" title="ค้นหารถ" aria-label="ค้นหารถ" className={`${iconBtn.replace("inline-flex", "hidden")} xl:inline-flex`}>
              <SearchIcon className="size-5" />
            </Link>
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
      {/* Phones: a search box under the header, except on pages that have their own search or form
          (listed here, or marked with data-own-search, like the 404 page). */}
      <HideOn paths={["/", "/cars*", "/messages*", "/notifications", "/sell*", "/my*", "/admin*", "/login", "/auth*"]}>
        <Form action="/cars" role="search" className="px-4 pb-1 pt-3 md:hidden [body:has([data-own-search])_&]:hidden">
          <label className="flex h-12 items-center gap-2.5 rounded-full border border-ln bg-sf px-4 text-mu focus-within:border-ac">
            <SearchIcon className="size-5 shrink-0" />
            <input
              type="search"
              name="q"
              placeholder="ค้นหายี่ห้อ รุ่น หรือจังหวัด"
              aria-label="ค้นหารถ"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-tx outline-none placeholder:text-mu"
            />
          </label>
        </Form>
      </HideOn>
    </>
  );
}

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
  const [{ data: profile }, unreadRes, notifRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_unread_chats"),
    supabase.rpc("my_unread_notifications"),
  ]);
  const unread = typeof unreadRes.data === "number" ? unreadRes.data : 0;
  const notifications = typeof notifRes.data === "number" ? notifRes.data : 0;
  const name = profile?.display_name?.trim() || user.email || "?";
  const avatarPath = (profile?.avatar_path as string | null | undefined) ?? null;
  const account = { id: user.id, name, avatarPath, isAdmin: profile?.role === "admin" };

  return (
    <>
      <UnreadWatcher account={account} initialUnread={unread} initialNotifications={notifications} />
      {/* Desktop: icon shortcuts + account dropdown */}
      <div className="hidden items-center gap-2 lg:flex">
        <Link href="/my/favorites" title="รถที่ชอบ" aria-label="รถที่ชอบ" className={iconBtn}>
          <HeartIcon className="size-5" />
        </Link>
        <NotificationsLink initialUnread={notifications} className={iconBtn} />
        <MessagesLink initialUnread={unread} className={iconBtn} />
        <AccountMenu account={account} />
      </div>
      {/* Phones and tablets: favourites, and the avatar goes to the profile; the rest is in the menu. */}
      <Link
        href="/my/favorites"
        title="รถที่ชอบ"
        aria-label="รถที่ชอบ"
        className="btn inline-flex size-11 items-center justify-center rounded-full text-tx hover:text-ac2 lg:hidden dark:hover:text-ac"
      >
        <HeartIcon className="size-[22px]" />
      </Link>
      <NotificationsLink
        initialUnread={notifications}
        className="btn inline-flex size-11 items-center justify-center rounded-full text-tx hover:text-ac2 lg:hidden dark:hover:text-ac"
      />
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

const FOOTER_GROUPS = [
  {
    title: "ซื้อรถ",
    links: [
      { href: "/cars", label: "ค้นหารถ" },
      { href: "/wanted", label: "ประกาศขอซื้อ" },
      { href: "/map", label: "แผนที่รถใกล้ฉัน" },
      { href: "/guides", label: "คู่มือรถมือสอง" },
    ],
  },
  {
    title: "ขายรถ",
    links: [
      { href: "/sell", label: "ลงขายรถฟรี" },
      { href: "/estimate", label: "ประเมินราคารถ" },
    ],
  },
  {
    title: "เครื่องมือ",
    links: [
      { href: "/loan", label: "คำนวณค่างวด" },
      { href: "/cost", label: "ค่าใช้รถจริง" },
      { href: "/brands", label: "ยี่ห้อรถ" },
    ],
  },
];

// Phones: one flat two-column list, the most used first.
const MOBILE_LINKS = ["/cars", "/sell", "/wanted", "/estimate", "/map", "/loan", "/guides", "/brands"].map(
  (href) => FOOTER_GROUPS.flatMap((g) => g.links).find((l) => l.href === href)!,
);

const LEGAL_LINKS = [
  { href: "/privacy", label: "ความเป็นส่วนตัว" },
  { href: "/terms", label: "ข้อตกลง" },
  { href: "/contact", label: "ติดต่อเรา" },
];

const footLink = "transition-colors hover:text-ac2 dark:hover:text-ac";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-ln pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="mx-auto max-w-6xl px-4 pt-9 md:flex md:justify-between md:gap-16 md:pb-12 md:pt-14">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm leading-relaxed text-mu">ตลาดรถมือสองออนไลน์ คุยกับผู้ขายตรง ลงประกาศฟรี</p>
        </div>

        <nav aria-label="ลิงก์ท้ายเว็บ" className="hidden gap-16 md:flex lg:gap-20">
          {FOOTER_GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="mb-3.5 text-[13px] font-semibold text-mu">{g.title}</h3>
              <ul className="space-y-2.5 text-[15px] text-tx">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={footLink}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <nav aria-label="ลิงก์ท้ายเว็บ" className="mt-5 md:hidden">
          <ul className="grid grid-cols-2 gap-x-3 text-[15px] text-tx">
            {MOBILE_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={`block py-2.5 ${footLink}`}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mx-auto max-w-6xl px-4">
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-ln py-5 text-[13px] text-mu md:mt-0">
          <p>© 2car · ตลาดรถมือสอง</p>
          <nav aria-label="นโยบายและการติดต่อ" className="flex flex-wrap gap-x-5 gap-y-1.5">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="transition-colors hover:text-tx">
                {l.label}
              </Link>
            ))}
          </nav>
          <a href="#" className="ml-auto hidden items-center gap-1.5 transition-colors hover:text-tx sm:inline-flex">
            กลับขึ้นด้านบน
            <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
}
