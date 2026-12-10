import type { ReactNode } from "react";

export type Tone = "danger" | "success" | "warning" | "info";
export type ToneIconName = "trash" | "alert" | "check" | "x" | "clock" | "chat";

const TONE: Record<Tone, string> = {
  danger: "bg-red-500/15 text-red-600 dark:text-red-400",
  success: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  info: "bg-ac/15 text-ac2 dark:text-ac",
};

const PATHS: Record<ToneIconName, string> = {
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  alert: "M12 9v4M12 17h.01M10.3 4.1 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.1a2 2 0 0 0-3.4 0Z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  x: "M12 8v5M12 16.5h.01M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z",
  clock: "M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z",
  chat: "M4 5h16v11H9l-5 4V5Z",
};

/** A line icon in a tinted circle: the mark at the top of a popup, toast or notice. */
export function ToneIcon({ tone, icon, size = "md" }: { tone: Tone; icon: ToneIconName; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full ${TONE[tone]} ${size === "sm" ? "size-9" : "size-11"}`}
    >
      <svg viewBox="0 0 24 24" className={size === "sm" ? "size-[18px]" : "size-[22px]"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={PATHS[icon]} />
      </svg>
    </span>
  );
}

const BOX: Record<Tone, string> = {
  danger: "border-red-500/30 bg-red-500/[0.07]",
  success: "border-emerald-500/30 bg-emerald-500/[0.07]",
  warning: "border-amber-500/35 bg-amber-500/[0.08]",
  info: "border-ac/30 bg-ac/[0.07]",
};

/** In-page message: a warning, an error or a "saved" note, with an icon and an optional button. */
export function Notice({
  tone,
  icon,
  title,
  children,
  action,
  role = tone === "danger" ? "alert" : "status",
  className = "",
}: {
  tone: Tone;
  icon: ToneIconName;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  role?: "alert" | "status";
  className?: string;
}) {
  return (
    <div role={role} className={`flex items-center gap-3.5 rounded-[18px] border p-3.5 sm:px-4 ${BOX[tone]} ${className}`}>
      <ToneIcon tone={tone} icon={icon} size="sm" />
      <p className="min-w-0 flex-1 text-[14.5px] leading-relaxed">
        {title && <b className="font-semibold text-tx">{title}</b>} {children && <span className="text-mu">{children}</span>}
      </p>
      {action}
    </div>
  );
}
