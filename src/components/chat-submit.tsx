"use client";

import { useFormStatus } from "react-dom";

function Bubble({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
      <path d="M4 5h16v11H9l-5 4V5Z" />
      <path d="M8 9.5h8M8 12.5h5" strokeLinecap="round" />
    </svg>
  );
}

export function ChatSubmit({ variant }: { variant: "full" | "icon" }) {
  const { pending } = useFormStatus();
  if (variant === "icon") {
    return (
      <button
        type="submit"
        disabled={pending}
        aria-label="แชทกับผู้ขาย"
        className="rounded-xl bg-inv p-3 text-invtx disabled:opacity-60"
      >
        <Bubble className="size-5" />
      </button>
    );
  }
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn flex w-full items-center justify-center gap-2 rounded-xl bg-inv px-4 py-2.5 font-semibold text-invtx disabled:opacity-60"
    >
      <Bubble className="size-5" />
      {pending ? "กำลังเปิดแชท..." : "แชทกับผู้ขาย"}
    </button>
  );
}
