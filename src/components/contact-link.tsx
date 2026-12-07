"use client";

import type { ComponentProps } from "react";
import { trackContact } from "@/app/cars/[id]/actions";

/** A phone / LINE link that also counts the click for the seller's dashboard. */
export function ContactLink({
  carId,
  kind,
  onClick,
  ...props
}: ComponentProps<"a"> & { carId: string; kind: "phone" | "line" }) {
  return (
    <a
      {...props}
      onClick={(e) => {
        onClick?.(e);
        void trackContact(carId, kind);
      }}
    />
  );
}
