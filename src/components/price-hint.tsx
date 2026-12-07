"use client";

import { useEffect, useRef, useState } from "react";
import { estimateForSell } from "@/app/estimate/actions";
import type { Brand } from "@/lib/cars";
import { formatNumber } from "@/lib/format";
import type { MarketEstimate } from "@/lib/market-price";

/**
 * Market price hint under the sell form's price field. Watches brand, model, year and mileage
 * in the surrounding <form> and asks the server once they stop changing.
 */
export function PriceHint({ brands, excludeId }: { brands: Pick<Brand, "id" | "slug">[]; excludeId?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [estimate, setEstimate] = useState<MarketEstimate | null>(null);
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastKey = "";
    let alive = true;

    const read = () => {
      const fd = new FormData(form);
      const brand = brands.find((b) => String(b.id) === fd.get("brand_id"));
      const model = String(fd.get("model") ?? "").trim();
      const year = Number(fd.get("year"));
      const mileageRaw = String(fd.get("mileage") ?? "").trim();
      setPrice(Number(fd.get("price")) || null);
      if (!brand || !model || !year) return null;
      return { brandSlug: brand.slug, model, year, mileage: mileageRaw ? Number(mileageRaw) : null, excludeId };
    };

    const check = () => {
      const input = read();
      const key = JSON.stringify(input);
      if (key === lastKey) return;
      lastKey = key;
      clearTimeout(timer);
      if (!input) return setEstimate(null);
      timer = setTimeout(async () => {
        const e = await estimateForSell(input).catch(() => null);
        if (alive && JSON.stringify(read()) === key) setEstimate(e);
      }, 600);
    };

    check();
    form.addEventListener("input", check);
    form.addEventListener("change", check);
    return () => {
      alive = false;
      clearTimeout(timer);
      form.removeEventListener("input", check);
      form.removeEventListener("change", check);
    };
  }, [brands, excludeId]);

  function applyMid() {
    const input = ref.current?.closest("form")?.elements.namedItem("price");
    if (!(input instanceof HTMLInputElement) || !estimate) return;
    input.value = String(estimate.mid);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  const note =
    estimate && price
      ? price < estimate.low
        ? "ต่ำกว่าช่วงตลาด ขายได้เร็วแต่อาจได้น้อยไป"
        : price > estimate.high
          ? "สูงกว่าช่วงตลาด อาจมีคนติดต่อน้อย"
          : "อยู่ในช่วงราคาตลาด"
      : null;

  return (
    <p ref={ref} aria-live="polite" className="mt-1.5 text-xs text-mu empty:hidden">
      {estimate && (
        <>
          ราคาตลาดรุ่นนี้ ฿{formatNumber(estimate.low)} – ฿{formatNumber(estimate.high)} (จาก {estimate.count} คัน)
          {note && <span className="text-tx"> · {note}</span>}{" "}
          <button type="button" onClick={applyMid} className="font-semibold text-ac2 hover:underline dark:text-ac">
            ใช้ราคากลาง ฿{formatNumber(estimate.mid)}
          </button>
        </>
      )}
    </p>
  );
}
