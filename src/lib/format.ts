const thb = new Intl.NumberFormat("th-TH");

export function formatPrice(n: number) {
  return `฿${thb.format(n)}`;
}

export function formatNumber(n: number) {
  return thb.format(n);
}

export function formatMileage(km: number) {
  return `${thb.format(km)} กม.`;
}
