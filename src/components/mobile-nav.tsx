"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { signOut } from "@/app/auth/actions";
import { hidesTabBar } from "@/lib/nav";
import { accountStore, menuStore, notifStore, unreadStore } from "@/lib/ui-store";
import { ACCOUNT_MENU, ADMIN_ITEM } from "./account-menu";
import { Avatar } from "./avatar";
import {
  BookIcon,
  HandIcon,
  CalculatorIcon,
  CarIcon,
  ChartIcon,
  ChatIcon,
  CloseIcon,
  GaugeIcon,
  GridIcon,
  HomeIcon,
  LogoutIcon,
  MenuIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
} from "./icons";
import { ThemeToggle } from "./theme-toggle";

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

function Badge({ count, className = "" }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={`flex min-w-[18px] items-center justify-center rounded-full bg-ac px-1 text-[10px] font-bold leading-[18px] text-on ring-2 ring-card ${className}`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/** Renders its children except on the given pages: an exact path, or "/x*" for /x and everything under it. */
export function HideOn({ paths, children }: { paths: string[]; children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <HideOnInner paths={paths}>{children}</HideOnInner>
    </Suspense>
  );
}

function HideOnInner({ paths, children }: { paths: string[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const hidden = paths.some((p) => {
    if (!p.endsWith("*")) return pathname === p;
    const base = p.slice(0, -1);
    return pathname === base || pathname.startsWith(`${base}/`);
  });
  return hidden ? null : children;
}

// ---------------------------------------------------------------------------
// Bottom tab bar (phones)
// ---------------------------------------------------------------------------
export function TabBar() {
  return (
    <Suspense fallback={null}>
      <TabBarInner />
    </Suspense>
  );
}

function TabBarInner() {
  const pathname = usePathname();
  const unread = unreadStore.use();
  const menuOpen = menuStore.use();
  if (hidesTabBar(pathname)) return null;

  const tab = (href: string, label: string, icon: React.ReactNode, badge = 0) => {
    const active = !menuOpen && isActive(pathname, href);
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`relative flex flex-1 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition-colors ${
          active ? "text-ac2 dark:text-ac" : "text-mu hover:text-tx"
        }`}
      >
        <span className="relative">
          {icon}
          <Badge count={badge} className="absolute -right-2.5 -top-1.5" />
        </span>
        {label}
        <span
          aria-hidden
          className={`absolute top-0 h-0.5 w-8 rounded-full bg-ac transition-opacity ${active ? "opacity-100" : "opacity-0"}`}
        />
      </Link>
    );
  };

  return (
    <nav
      aria-label="เมนูลัด"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ln bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.35)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto flex max-w-md items-stretch px-1">
        {tab("/", "หน้าแรก", <HomeIcon className="size-6" />)}
        {tab("/cars", "ค้นหา", <SearchIcon className="size-6" />)}
        <Link
          href="/sell"
          aria-current={isActive(pathname, "/sell") ? "page" : undefined}
          className="flex flex-1 flex-col items-center gap-0.5 pb-1.5 text-[11px] font-semibold text-tx"
        >
          <span className="-mt-4 flex size-12 items-center justify-center rounded-2xl bg-ac text-on shadow-[0_10px_22px_-8px_rgb(255_106_19/0.9)] ring-4 ring-card transition-transform active:scale-95">
            <PlusIcon className="size-6" />
          </span>
          ลงขาย
        </Link>
        {tab("/messages", "ข้อความ", <ChatIcon className="size-6" />, unread)}
        <button
          type="button"
          onClick={() => menuStore.set(!menuOpen)}
          aria-expanded={menuOpen}
          aria-controls="menu-sheet"
          className={`relative flex flex-1 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition-colors ${
            menuOpen ? "text-ac2 dark:text-ac" : "text-mu hover:text-tx"
          }`}
        >
          <MenuIcon className="size-6" />
          เมนู
        </button>
      </div>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Menu button for tablets (no tab bar there, no full nav yet)
// ---------------------------------------------------------------------------
export function MenuButton() {
  const open = menuStore.use();
  return (
    <button
      type="button"
      onClick={() => menuStore.set(!open)}
      aria-expanded={open}
      aria-controls="menu-sheet"
      aria-label="เมนู"
      className="btn hidden size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ln bg-card text-tx md:inline-flex lg:hidden"
    >
      <MenuIcon className="size-5" />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Menu sheet: slides up on phones, in from the right on tablets
// ---------------------------------------------------------------------------
export function MenuSheet() {
  return (
    <Suspense fallback={null}>
      <MenuSheetInner />
    </Suspense>
  );
}

const EXPLORE = [
  { href: "/cars", label: "ค้นหารถ", icon: SearchIcon },
  { href: "/brands", label: "ยี่ห้อรถ", icon: GridIcon },
  { href: "/estimate", label: "ประเมินราคา", icon: ChartIcon },
  { href: "/loan", label: "คำนวณค่างวด", icon: CalculatorIcon },
  { href: "/cost", label: "ค่าใช้รถจริง", icon: GaugeIcon },
  { href: "/compare", label: "เปรียบเทียบรถ", icon: CarIcon },
  { href: "/wanted", label: "ประกาศขอซื้อ", icon: HandIcon },
  { href: "/guides", label: "คู่มือรถมือสอง", icon: BookIcon },
  { href: "/map", label: "แผนที่ / ใกล้ฉัน", icon: PinIcon },
];

function MenuSheetInner() {
  const open = menuStore.use();
  const account = accountStore.use();
  const unread = unreadStore.use();
  const notes = notifStore.use();
  const pathname = usePathname();
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = () => menuStore.set(false);

  // Close when the page changes.
  useEffect(() => {
    menuStore.set(false);
  }, [pathname]);

  // While open: Escape closes, the page behind doesn't scroll, focus starts on "close".
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && menuStore.set(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  if (!open) return null;

  const row = (href: string, label: string, Icon: (p: { className?: string }) => React.ReactNode, badge = 0) => (
    <li key={href}>
      <Link
        href={href}
        onClick={close}
        aria-current={isActive(pathname, href) ? "page" : undefined}
        className="flex items-center gap-3 rounded-2xl px-3 py-3 text-[15px] font-medium text-tx transition-colors hover:bg-sf aria-[current=page]:bg-sf aria-[current=page]:text-ac2 dark:aria-[current=page]:text-ac"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-sf text-mu">
          <Icon className="size-5" />
        </span>
        <span className="flex-1">{label}</span>
        <Badge count={badge} />
        <span aria-hidden className="text-mu">
          ›
        </span>
      </Link>
    </li>
  );

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button type="button" aria-label="ปิดเมนู" tabIndex={-1} onClick={close} className="sheet-fade absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
      <div
        id="menu-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="เมนู"
        className="sheet-up absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[28px] border-t border-ln bg-card shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[400px] md:rounded-none md:rounded-l-[28px] md:border-l md:border-t-0"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-ln md:hidden" aria-hidden />

        {/* Who is signed in */}
        <div className="flex items-center gap-3 px-5 pb-3 pt-3 md:pt-6">
          {account ? (
            <Link href="/my/profile" onClick={close} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar path={account.avatarPath} name={account.name} size={48} />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-tx">{account.name}</span>
                <span className="block text-xs text-ac2 dark:text-ac">ดูและแก้ไขโปรไฟล์</span>
              </span>
            </Link>
          ) : account === null ? (
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold text-tx">ยินดีต้อนรับสู่ 2car</p>
              <p className="text-xs text-mu">เข้าสู่ระบบเพื่อแชท บันทึกรถที่ชอบ และลงขาย</p>
            </div>
          ) : (
            <div className="h-12 flex-1" />
          )}
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="ปิดเมนู"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sf text-tx hover:bg-ln"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-2 px-2">
            {account === null && (
              <Link href="/login" onClick={close} className="btn col-span-2 rounded-2xl border-[1.5px] border-ln py-3 text-center font-semibold text-tx">
                เข้าสู่ระบบ / สมัครสมาชิก
              </Link>
            )}
            <Link
              href="/sell"
              onClick={close}
              className="btn col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-ac py-3 font-semibold text-on shadow-[0_10px_24px_-12px_rgb(255_106_19/0.9)]"
            >
              <PlusIcon className="size-5" /> ลงขายรถฟรี
            </Link>
          </div>

          <p className="mt-5 px-4 text-xs font-semibold uppercase tracking-wide text-mu">สำรวจ</p>
          <ul className="mt-2 grid grid-cols-2 gap-2 px-2">
            {EXPLORE.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={close}
                  aria-current={isActive(pathname, href) ? "page" : undefined}
                  className="flex h-full flex-col gap-2 rounded-2xl border border-ln p-3 text-sm font-semibold text-tx transition-colors hover:border-ac aria-[current=page]:border-ac aria-[current=page]:bg-sf"
                >
                  <Icon className="size-6 text-ac2 dark:text-ac" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>

          {account && (
            <>
              <p className="mt-5 px-4 text-xs font-semibold uppercase tracking-wide text-mu">บัญชีของฉัน</p>
              <ul className="mt-1">
                {(account.isAdmin ? [...ACCOUNT_MENU, ADMIN_ITEM] : ACCOUNT_MENU).map((i) =>
                  row(i.href, i.label, i.icon, "badge" in i && i.badge ? (i.badge === "chats" ? unread : notes) : 0),
                )}
              </ul>
            </>
          )}

          <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 px-4 text-xs text-mu">
            <Link href="/contact" onClick={close} className="hover:text-tx">
              ติดต่อเรา
            </Link>
            <Link href="/privacy" onClick={close} className="hover:text-tx">
              ความเป็นส่วนตัว
            </Link>
            <Link href="/terms" onClick={close} className="hover:text-tx">
              ข้อตกลง
            </Link>
          </p>

          <div className="mt-3 flex items-center justify-between rounded-2xl bg-sf px-4 py-2.5">
            <span className="text-sm font-medium text-tx">โหมดสว่าง / มืด</span>
            <ThemeToggle />
          </div>

          {account && (
            <form action={signOut} className="mt-2">
              <button
                type="submit"
                className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
              >
                <LogoutIcon className="size-5" /> ออกจากระบบ
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
