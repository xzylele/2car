"use server";

import { type MarketEstimate, getMarketEstimate } from "@/lib/market-price";

/** Market range for the sell form's price hint. */
export async function estimateForSell(input: {
  brandSlug: string;
  model: string;
  year: number;
  mileage: number | null;
  excludeId?: string;
}): Promise<MarketEstimate | null> {
  const model = String(input.model ?? "").trim().slice(0, 60);
  const year = Number(input.year);
  if (!/^[a-z0-9-]{1,40}$/.test(String(input.brandSlug)) || !model || !Number.isInteger(year)) return null;
  const mileage = input.mileage != null && Number.isFinite(Number(input.mileage)) ? Number(input.mileage) : null;
  const excludeId = input.excludeId && /^[0-9a-f-]{36}$/i.test(input.excludeId) ? input.excludeId : undefined;
  return getMarketEstimate({ brandSlug: input.brandSlug, model, year, mileage, excludeId });
}
