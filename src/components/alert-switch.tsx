"use client";

import { useOptimistic, useTransition } from "react";

/** Small on/off switch for an alert setting; flips at once and saves in the background. */
export function AlertSwitch({
  on,
  label,
  onChange,
  showLabel = false,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => Promise<void>;
  showLabel?: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(on);
  const [, start] = useTransition();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={optimistic}
      aria-label={showLabel ? undefined : label}
      title={label}
      onClick={() =>
        start(async () => {
          setOptimistic(!optimistic);
          await onChange(!optimistic);
        })
      }
      className="inline-flex items-center gap-2 rounded-full text-sm text-tx"
    >
      <span
        aria-hidden
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${optimistic ? "bg-ac" : "bg-ln"}`}
      >
        <span
          className={`absolute left-0 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${
            optimistic ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </span>
      {showLabel && label}
    </button>
  );
}
