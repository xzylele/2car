import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { isDemoMode } from "@/lib/cars";
import { getUser } from "@/lib/auth";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/" className="text-xl font-bold tracking-tight text-zinc-900">
          2<span className="text-blue-600">car</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/cars" className="hidden rounded-lg px-3 py-2 text-zinc-700 hover:bg-zinc-100 sm:block">
            ค้นหารถ
          </Link>
          {!isDemoMode && (
            <Suspense fallback={<span className="w-16" />}>
              <AccountLinks />
            </Suspense>
          )}
          <Link
            href="/sell"
            className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          >
            ลงขายรถ
          </Link>
        </nav>
      </div>
    </header>
  );
}

async function AccountLinks() {
  const user = await getUser();
  if (!user) {
    return (
      <Link href="/login" className="rounded-lg px-3 py-2 text-zinc-700 hover:bg-zinc-100">
        เข้าสู่ระบบ
      </Link>
    );
  }
  return (
    <>
      <Link href="/my/favorites" className="hidden rounded-lg px-3 py-2 text-zinc-700 hover:bg-zinc-100 sm:block">
        รถที่ชอบ
      </Link>
      <Link href="/my/cars" className="rounded-lg px-3 py-2 text-zinc-700 hover:bg-zinc-100">
        ประกาศของฉัน
      </Link>
      <form action={signOut}>
        <button type="submit" className="rounded-lg px-3 py-2 text-zinc-500 hover:bg-zinc-100">
          ออก
        </button>
      </form>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-zinc-200 py-8 text-center text-sm text-zinc-500">
      2car · ตลาดรถมือสอง
    </footer>
  );
}
