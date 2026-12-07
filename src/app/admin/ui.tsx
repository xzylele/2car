"use client";

import { useFormStatus } from "react-dom";

// Submit button for admin forms: optional confirm() prompt and a pending state.
export function ActionButton({
  children,
  confirmText,
  tone = "default",
}: {
  children: React.ReactNode;
  confirmText?: string;
  tone?: "default" | "accent" | "danger";
}) {
  const { pending } = useFormStatus();
  const toneCls = {
    default: "border-[1.5px] border-ln text-tx hover:border-ac",
    accent: "bg-ac text-on",
    danger: "border-[1.5px] border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400",
  }[tone];

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (confirmText && !confirm(confirmText)) e.preventDefault();
      }}
      className={`btn whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${toneCls}`}
    >
      {pending ? "กำลังทำ..." : children}
    </button>
  );
}
