/** 3 -> "3", 2.345 -> "2.3". Rounds up small needs so "0" is never shown for work left. */
export function formatAmount(value: number): string {
  if (value > 0 && value < 0.1) return "0.1";
  return new Intl.NumberFormat("en-GB", { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}
