"use client";

import { type ReactNode, type RefObject, useRef } from "react";
import { ToneIcon, type ToneIconName } from "./notice";

export { ToneIcon };

/**
 * One look for every popup on the site: a card in the middle of the screen,
 * a sheet from the bottom on phones. Use on a <dialog> opened with showModal().
 */
export const DIALOG_CLASS =
  "modal m-auto w-[min(28rem,calc(100%-2rem))] rounded-3xl border border-ln bg-card p-0 text-left text-tx shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] backdrop:bg-black/60 backdrop:backdrop-blur-[2px] max-sm:mx-0 max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[env(safe-area-inset-bottom)]";

export const btnGhost =
  "btn inline-flex h-12 flex-1 items-center justify-center rounded-full border-[1.5px] border-ln px-5 text-[15px] font-semibold text-tx hover:border-ac sm:h-11";
export const btnPrimary =
  "btn inline-flex h-12 flex-1 items-center justify-center rounded-full bg-ac px-5 text-[15px] font-semibold text-on disabled:opacity-60 sm:h-11";
export const btnDanger =
  "btn inline-flex h-12 flex-1 items-center justify-center rounded-full bg-red-600 px-5 text-[15px] font-semibold text-white hover:bg-red-700 disabled:opacity-60 sm:h-11";

/** Close button (×) for the corner of a popup. */
export function CloseButton({ onClick, label = "ปิด" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sf text-mu transition-colors hover:bg-ln hover:text-tx"
    >
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  );
}

/** Closes a modal <dialog> when its backdrop (the dialog element itself) is clicked. */
export function closeOnBackdrop(e: React.MouseEvent<HTMLDialogElement>) {
  if (e.target === e.currentTarget) e.currentTarget.close();
}

/** "Are you sure?" popup. Open it with dialogRef.current.showModal(). */
export function ConfirmDialog({
  dialogRef,
  title,
  children,
  confirmLabel,
  icon = "trash",
  danger = true,
  onConfirm,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  icon?: ToneIconName;
  /** false: a red-free confirm for actions that undo or restore something. */
  danger?: boolean;
  onConfirm: () => void;
}) {
  const close = () => dialogRef.current?.close();
  return (
    <dialog ref={dialogRef} aria-label={title} onClick={closeOnBackdrop} className={DIALOG_CLASS}>
      <div className="p-6 max-sm:pt-3">
        <div aria-hidden className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-ln sm:hidden" />
        <ToneIcon tone={danger ? "danger" : "info"} icon={icon} />
        <h2 className="mt-4 font-display text-xl font-semibold">{title}</h2>
        {children && <div className="mt-2 text-[15px] leading-relaxed text-mu">{children}</div>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
          <button type="button" onClick={close} className={btnGhost} autoFocus>
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              onConfirm();
            }}
            className={danger ? btnDanger : btnPrimary}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** A button that asks first, then runs onConfirm. */
export function ConfirmButton({
  title,
  body,
  confirmLabel,
  onConfirm,
  disabled,
  className,
  children,
}: {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => ref.current?.showModal()} className={className}>
        {children}
      </button>
      <ConfirmDialog dialogRef={ref} title={title} confirmLabel={confirmLabel} onConfirm={onConfirm}>
        {body}
      </ConfirmDialog>
    </>
  );
}
