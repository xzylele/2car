"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { ConfirmDialog } from "@/components/dialog";

// Submit button for admin forms: optional "are you sure?" popup and a pending state.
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
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);
  // "Title? Details" → a short heading and the rest under it.
  const [question, ...rest] = (confirmText ?? "").split("? ");
  const toneCls = {
    default: "border-[1.5px] border-ln text-tx hover:border-ac",
    accent: "bg-ac text-on",
    danger: "border-[1.5px] border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400",
  }[tone];

  return (
    <>
      <button
        ref={button}
        type="submit"
        disabled={pending}
        onClick={(e) => {
          if (!confirmText || confirmed.current) {
            confirmed.current = false;
            return;
          }
          e.preventDefault();
          dialog.current?.showModal();
        }}
        className={`btn whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${toneCls}`}
      >
        {pending ? "กำลังทำ..." : children}
      </button>
      {confirmText && (
        <ConfirmDialog
          dialogRef={dialog}
          title={rest.length ? `${question}?` : question}
          confirmLabel="ยืนยัน"
          icon={tone === "danger" ? "alert" : "check"}
          danger={tone === "danger"}
          onConfirm={() => {
            // Submit through the same button, so its name/value reach the action.
            confirmed.current = true;
            button.current?.click();
          }}
        >
          {rest.length ? rest.join("? ") : null}
        </ConfirmDialog>
      )}
    </>
  );
}
