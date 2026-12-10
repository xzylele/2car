"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { signOut } from "@/app/auth/actions";
import { type Account, notifStore, unreadStore } from "@/lib/ui-store";
import { Avatar } from "./avatar";
import { BellIcon, CalendarIcon, CarIcon, ChatIcon, GavelIcon, HandIcon, HeartIcon, LogoutIcon, SearchIcon, ShieldIcon, StarIcon, UserIcon } from "./icons";

type Icon = (p: { className?: string }) => React.ReactNode;

/** Account pages, shared by the desktop dropdown and the phone menu sheet. */
export const ACCOUNT_MENU: { href: string; label: string; icon: Icon; badge?: "chats" | "notifications" }[] = [
  { href: "/my/cars", label: "ประกาศของฉัน", icon: CarIcon },
  { href: "/notifications", label: "การแจ้งเตือน", icon: BellIcon, badge: "notifications" },
  { href: "/messages", label: "ข้อความ", icon: ChatIcon, badge: "chats" },
  { href: "/my/appointments", label: "นัดหมาย", icon: CalendarIcon },
  { href: "/my/favorites", label: "รถที่ชอบ", icon: HeartIcon },
  { href: "/my/bids", label: "ประมูลของฉัน", icon: GavelIcon },
  { href: "/my/searches", label: "การค้นหาที่บันทึก", icon: SearchIcon },
  { href: "/my/wanted", label: "ประกาศขอซื้อ", icon: HandIcon },
  { href: "/my/reviews", label: "รีวิว", icon: StarIcon },
  { href: "/my/profile", label: "โปรไฟล์", icon: UserIcon },
];
export const ADMIN_ITEM = { href: "/admin/overview", label: "แอดมิน", icon: ShieldIcon as Icon };

/** Desktop: avatar button that opens a dropdown with the account pages. */
export function AccountMenu({ account }: { account: Account }) {
  return (
    <Suspense fallback={<Avatar path={account.avatarPath} name={account.name} size={36} />}>
      <AccountMenuInner account={account} />
    </Suspense>
  );
}

function AccountMenuInner({ account }: { account: Account }) {
  // Remember which page the menu was opened on: navigating away closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const counts = { chats: unreadStore.use(), notifications: notifStore.use() };
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement>(null);
  const items = account.isAdmin ? [...ACCOUNT_MENU, ADMIN_ITEM] : ACCOUNT_MENU;
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpenOn(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`บัญชีของ ${account.name}`}
        className={`btn flex items-center gap-1.5 rounded-full border-[1.5px] py-0.5 pl-0.5 pr-2.5 text-sm xl:gap-2 xl:pr-3 font-semibold text-tx transition-colors ${
          open ? "border-ac bg-card" : "border-ln bg-card hover:border-ac"
        }`}
      >
        <Avatar path={account.avatarPath} name={account.name} size={34} />
        <span className="hidden max-w-[7rem] truncate xl:inline">{account.name}</span>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className={`size-4 text-mu transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="toast-in absolute right-0 top-[calc(100%+10px)] z-50 w-72 overflow-hidden rounded-3xl border border-ln bg-card p-2 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.45)]"
        >
          <Link
            href="/my/profile"
            role="menuitem"
            className="flex items-center gap-3 rounded-2xl bg-sf p-3 transition-colors hover:bg-ln/60"
          >
            <Avatar path={account.avatarPath} name={account.name} size={44} />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-tx">{account.name}</span>
              <span className="block text-xs text-ac2 dark:text-ac">ดูและแก้ไขโปรไฟล์</span>
            </span>
          </Link>
          <ul className="mt-1.5">
            {items
              .filter((i) => i.href !== "/my/profile")
              .map(({ href, label, icon: Icon, ...rest }) => {
                const badge = "badge" in rest && rest.badge ? counts[rest.badge as keyof typeof counts] : 0;
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      role="menuitem"
                      aria-current={active ? "page" : undefined}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-tx transition-colors hover:bg-sf aria-[current=page]:text-ac2 dark:aria-[current=page]:text-ac"
                    >
                      <Icon className="size-[18px] text-mu" />
                      <span className="flex-1">{label}</span>
                      {badge > 0 && (
                        <span className="min-w-5 rounded-full bg-ac px-1.5 text-center text-[11px] font-bold leading-5 text-on">
                          {badge > 9 ? "9+" : badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
          </ul>
          <form action={signOut} className="mt-1 border-t border-ln pt-1">
            <button
              type="submit"
              role="menuitem"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400"
            >
              <LogoutIcon className="size-[18px]" /> ออกจากระบบ
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** Header shell: a soft shadow and firmer background once the page is scrolled. */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={`sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)] backdrop-blur-md transition-[background-color,box-shadow,border-color] duration-300 ${
        scrolled ? "border-ln bg-bg/90 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.35)]" : "border-transparent bg-bg/70"
      }`}
    >
      {children}
    </header>
  );
}
