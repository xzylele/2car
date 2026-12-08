import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { PinIcon } from "@/components/icons";
import { type WantedAd, budgetLabel, wantedSpecs, wantedStatusLabel, wantedTitle } from "@/lib/wanted";

const dateFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short" });

/** One wanted ad on the board. `fits`: how many of the viewer's cars can be offered to it. */
export function WantedCard({ ad, fits, showStatus }: { ad: WantedAd; fits?: number; showStatus?: boolean }) {
  const specs = wantedSpecs(ad);
  return (
    <Link
      href={`/wanted/${ad.id}`}
      className="lift group flex h-full flex-col rounded-3xl border border-ln bg-card p-5 hover:border-ac"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ac2 dark:text-ac">ต้องการซื้อ</p>
          <h3 className="mt-0.5 truncate text-lg font-bold text-tx">{wantedTitle(ad)}</h3>
        </div>
        {showStatus ? (
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
              ad.status === "open" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-sf text-mu"
            }`}
          >
            {wantedStatusLabel[ad.status]}
          </span>
        ) : (
          fits !== undefined &&
          fits > 0 && (
            <span className="shrink-0 rounded-full bg-ac px-2.5 py-1 text-xs font-semibold text-on">รถคุณตรง {fits} คัน</span>
          )
        )}
      </div>

      <p className="mt-2 font-display text-xl font-bold text-tx">{budgetLabel(ad)}</p>

      {specs.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {specs.map((s) => (
            <li key={s} className="rounded-full bg-sf px-2.5 py-1 text-xs text-tx">
              {s}
            </li>
          ))}
        </ul>
      )}

      {ad.note && <p className="mt-3 line-clamp-2 text-sm text-mu">{ad.note}</p>}

      <div className="mt-auto flex items-center gap-2 pt-4 text-xs text-mu">
        <Avatar path={ad.profiles?.avatar_path} name={ad.profiles?.display_name} size={22} />
        <span className="truncate">{ad.profiles?.display_name || "ผู้ใช้ 2car"}</span>
        <span aria-hidden>·</span>
        <span className="inline-flex shrink-0 items-center gap-1">
          <PinIcon className="size-3.5" />
          {ad.province ?? "ทุกจังหวัด"}
        </span>
        <span className="ml-auto shrink-0">
          {ad.offer_count > 0 ? `${ad.offer_count} ข้อเสนอ · ` : ""}
          {dateFmt.format(new Date(ad.created_at))}
        </span>
      </div>
    </Link>
  );
}
