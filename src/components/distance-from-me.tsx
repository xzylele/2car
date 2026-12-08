"use client";

import { useSyncExternalStore } from "react";
import { LOCATION_COOKIE, type LatLng, distanceKm, distanceLabel, parsePoint } from "@/lib/geo";

const noop = () => () => {};
const readCookie = () => document.cookie.split("; ").find((c) => c.startsWith(`${LOCATION_COOKIE}=`))?.split("=")[1] ?? "";

/** "ห่างจากคุณ ~25 กม." when the visitor has used "ใกล้ฉัน" before; nothing otherwise. */
export function DistanceFromMe({ at }: { at: LatLng | null }) {
  const raw = useSyncExternalStore(noop, readCookie, () => "");
  const me = parsePoint(raw);
  if (!me || !at) return null;
  return <span className="text-mu"> · ห่างจากคุณ {distanceLabel(distanceKm(me, at))}</span>;
}
