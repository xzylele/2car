import type { BodyType, FuelType } from "./cars";

// ---------------------------------------------------------------------------
// True cost of owning a used car in Thailand: what leaves your pocket each month
// (loan, fuel or electricity, insurance, tax, maintenance) plus the value the car
// loses by the time you sell it. Rough 2026 averages: an estimate, not a quote.
// Pure, so the car page, /cost and /compare all share it.
// ---------------------------------------------------------------------------

export type CostCar = { price: number; year: number; mileage: number; fuel: FuelType; body_type: BodyType };

export type CostInputs = {
  /** Kilometres driven per month. */
  kmPerMonth: number;
  /** Years you plan to keep the car (also the depreciation horizon). */
  years: number;
  /** Loan: 0% down means cash is not used; set useLoan false to pay cash. */
  useLoan: boolean;
  downPct: number;
  ratePct: number;
  months: number;
  /** Baht per litre (or per kWh for EVs). */
  energyPrice: number;
};

export const DEFAULT_INPUTS: Omit<CostInputs, "energyPrice"> = {
  kmPerMonth: 1500,
  years: 5,
  useLoan: true,
  downPct: 20,
  ratePct: 3.5,
  months: 72,
};

/** Default energy price: baht per litre, or per kWh for EVs (home charging with some fast charging). */
export const ENERGY_PRICE: Record<FuelType, number> = {
  gasoline: 37,
  hybrid: 37,
  diesel: 32,
  lpg_cng: 15,
  ev: 4.5,
};

export const energyUnit = (fuel: FuelType) => (fuel === "ev" ? "kWh" : "ลิตร");

/** km per litre (fuel) or kWh per 100 km (EV), by body type. */
function consumption(fuel: FuelType, body: BodyType) {
  const big = body === "suv" || body === "van" || body === "pickup";
  switch (fuel) {
    case "ev":
      return body === "van" ? 20 : big ? 18 : 15; // kWh / 100 km
    case "hybrid":
      return big ? 17 : 21;
    case "diesel":
      return body === "van" ? 10 : big ? 12.5 : 17;
    case "lpg_cng":
      return big ? 9 : 11;
    default:
      return body === "van" ? 8.5 : big ? 10.5 : 14;
  }
}

/** Yearly road tax (rough: engine size is not on the listing) and the compulsory พ.ร.บ. */
function yearlyTax(car: CostCar, age: number) {
  const base =
    car.fuel === "ev"
      ? 900
      : ({ sedan: 1700, hatchback: 1500, coupe: 2500, suv: 3500, pickup: 1450, van: 2600, other: 2000 } as const)[
          car.body_type
        ];
  // Private cars (not pickups) get 10% off per year from the 6th year, up to 50%.
  const discount = car.body_type === "pickup" ? 0 : Math.min(Math.max(age - 5, 0) * 0.1, 0.5);
  const prb = car.body_type === "pickup" ? 967 : car.body_type === "van" ? 1182 : 645;
  return Math.round(base * (1 - discount)) + prb;
}

/** First-class cover for younger cars, then class 2+ (much cheaper). EV premiums run higher. */
function yearlyInsurance(car: CostCar, value: number, age: number) {
  if (age > 10) return 8500;
  const rate = car.fuel === "ev" ? 0.032 : 0.022;
  return Math.round(Math.min(Math.max(value * rate, 13000), 60000));
}

/** Servicing, tyres, brakes, battery and small repairs per km, more for older / high-mileage cars. */
function maintenancePerKm(car: CostCar, age: number) {
  let perKm = car.fuel === "ev" ? 0.5 : car.fuel === "hybrid" ? 0.8 : car.fuel === "diesel" ? 1 : 0.9;
  if (age > 8) perKm *= 1.3;
  if (car.mileage > 150_000) perKm *= 1.2;
  return perKm;
}

/** Share of value lost per year (EVs lose value faster on the Thai used market). */
function depreciationRate(car: CostCar, age: number) {
  if (car.fuel === "ev") return age < 3 ? 0.18 : 0.13;
  if (car.body_type === "pickup") return 0.07;
  return age < 5 ? 0.1 : 0.08;
}

export type CostKey = "depreciation" | "interest" | "energy" | "fixed" | "maintenance";
export type CostPart = { key: CostKey; label: string; total: number };

/** Fixed order and labels: colour follows the category, never its size. */
export const COST_PARTS: { key: CostKey; label: string }[] = [
  { key: "depreciation", label: "ค่าเสื่อมราคา" },
  { key: "interest", label: "ดอกเบี้ยไฟแนนซ์" },
  { key: "energy", label: "ค่าน้ำมัน / ค่าไฟ" },
  { key: "fixed", label: "ประกัน ภาษี ค่าโอน" },
  { key: "maintenance", label: "ซ่อมบำรุง ยาง" },
];

export type CostResult = {
  /** True cost over the holding period: value lost + interest + running costs. */
  total: number;
  perMonth: number;
  perKm: number;
  parts: CostPart[];
  /** Cash out each month while the loan runs (installment + running costs). */
  cashPerMonth: number;
  installment: number;
  downPayment: number;
  /** Expected resale value at the end. */
  resale: number;
  /** Litres (or kWh) per month. */
  energyUnits: number;
};

/** `now` is the current year (passed in, so this stays pure). */
export function ownershipCost(car: CostCar, input: CostInputs, now: number): CostResult {
  const age = Math.max(now - car.year, 0);
  const months = input.years * 12;
  const km = input.kmPerMonth;

  // Flat-rate hire purchase; only the interest of months inside the holding period counts.
  const down = input.useLoan ? (car.price * input.downPct) / 100 : car.price;
  const financed = car.price - down;
  const loanInterest = input.useLoan ? financed * (input.ratePct / 100) * (input.months / 12) : 0;
  const installment = input.useLoan ? (financed + loanInterest) / input.months : 0;
  const interest = loanInterest * Math.min(1, months / input.months);

  const c = consumption(car.fuel, car.body_type);
  const units = car.fuel === "ev" ? (km * c) / 100 : km / c;
  const energyMonthly = units * input.energyPrice;

  // Yearly items, as the car ages and loses value.
  let insurance = 0;
  let tax = 0;
  let maintenance = 0;
  let value = car.price;
  for (let y = 0; y < input.years; y++) {
    const a = age + y;
    insurance += yearlyInsurance(car, value, a);
    tax += yearlyTax(car, a);
    maintenance += maintenancePerKm({ ...car, mileage: car.mileage + km * 12 * y }, a) * km * 12;
    value *= 1 - depreciationRate(car, a);
  }
  const resale = Math.round(value / 1000) * 1000;
  const transfer = Math.max(Math.round(car.price * 0.01), 2000);

  const totals: Record<CostKey, number> = {
    depreciation: car.price - resale,
    interest,
    energy: energyMonthly * months,
    fixed: insurance + tax + transfer,
    maintenance,
  };
  const parts = COST_PARTS.map((p) => ({ ...p, total: totals[p.key] }));
  const total = parts.reduce((n, p) => n + p.total, 0);
  const runningMonthly = energyMonthly + (insurance + tax + maintenance) / months;

  return {
    total,
    perMonth: total / months,
    perKm: total / (km * months),
    parts,
    cashPerMonth: installment + runningMonthly,
    installment,
    downPayment: down,
    resale,
    energyUnits: units,
  };
}
