import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CarGrid, CarGridSkeleton } from "@/components/car-card";
import { FilterPanel } from "@/components/filter-panel";
import { PageHeader } from "@/components/page-header";
import { SaveSearchButton } from "@/components/save-search-button";
import { SearchFilters } from "@/components/search-filters";
import { getUser } from "@/lib/auth";
import { type CarFilters, PAGE_SIZE, getBrands, isDemoMode, listCars, parseFilters } from "@/lib/cars";
import { marketVerdicts } from "@/lib/market-price";
import { formatNumber } from "@/lib/format";
import { searchQuery } from "@/lib/saved-searches";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "ค้นหารถมือสอง",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function CarsPage({ searchParams }: PageProps<"/cars">) {
  return (
    <>
    <PageHeader eyebrow="ค้นหารถ" title="รถมือสองพร้อมขาย">
      กรองตามงบ ปี ไมล์ เกียร์ และจังหวัด แล้วกดดูรายละเอียดรถที่สนใจ
    </PageHeader>
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-sf" />}>
          <Filters searchParams={searchParams} />
        </Suspense>
        <section>
          <Suspense fallback={<CarGridSkeleton count={12} />}>
            <Results searchParams={searchParams} />
          </Suspense>
        </section>
      </div>
    </div>
    </>
  );
}

async function Filters({ searchParams }: { searchParams: SearchParams }) {
  const [sp, brands] = await Promise.all([searchParams, getBrands()]);
  const filters = parseFilters(sp);
  const activeCount = Object.entries(filters).filter(
    ([k, v]) => v !== undefined && k !== "sort" && k !== "page",
  ).length;
  return (
    <FilterPanel activeCount={activeCount}>
      <SearchFilters brands={brands} filters={filters} />
    </FilterPanel>
  );
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const { cars: found, total } = await listCars(filters);
  // "ราคาดีกว่าตลาด" badges: one extra query for the whole page.
  const verdicts = await marketVerdicts(found);
  const cars = found.map((c) => ({ ...c, market: verdicts.get(c.id) }));
  const page = filters.page ?? 1;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (typeof v === "string" && v && k !== "page") params.set(k, v);
    }
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/cars?${qs}` : "/cars";
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-mu">พบ {formatNumber(total)} คัน</p>
        <Suspense fallback={null}>
          <SaveSearch filters={filters} />
        </Suspense>
      </div>
      <CarGrid cars={cars} />
      {lastPage > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-2 text-sm">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="rounded-lg border border-ln bg-card px-3 py-1.5">
              ← ก่อนหน้า
            </Link>
          )}
          <span className="px-2 text-mu">
            หน้า {page} / {lastPage}
          </span>
          {page < lastPage && (
            <Link href={pageHref(page + 1)} className="rounded-lg border border-ln bg-card px-3 py-1.5">
              ถัดไป →
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

// "Save this search" for the current filters; shows how many cars are new since the last visit.
async function SaveSearch({ filters }: { filters: CarFilters }) {
  const query = searchQuery(filters);
  if (isDemoMode || !query) return null;

  const user = await getUser();
  let savedId: string | null = null;
  let newCount = 0;
  if (user) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("saved_searches")
      .select("id, last_seen_at")
      .eq("user_id", user.id)
      .eq("query", query)
      .maybeSingle();
    if (data) {
      savedId = data.id as string;
      newCount = (await listCars({ ...filters, createdAfter: data.last_seen_at as string }, 1)).total;
    }
  }
  return <SaveSearchButton query={query} savedId={savedId} newCount={newCount} />;
}
