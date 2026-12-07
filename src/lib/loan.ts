// Thai hire-purchase loans use a flat interest rate on the financed amount.
export function monthlyPayment(price: number, downPct = 20, rate = 3.5, months = 72) {
  const financed = price * (1 - downPct / 100);
  return (financed + financed * (rate / 100) * (months / 12)) / months;
}
