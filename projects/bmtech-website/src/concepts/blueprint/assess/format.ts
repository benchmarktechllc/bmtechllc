/** Pure display formatters. All output is Latin-1 only (ASCII hyphen for negatives). */

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function whole(n: number): string {
  const r = Math.round(Math.abs(n));
  return group(r);
}

const isNegativeAfterRounding = (n: number, digits = 0) =>
  n < 0 && Math.round(Math.abs(n) * 10 ** digits) > 0;

export function formatCurrency(n: number): string {
  return `${isNegativeAfterRounding(n) ? "-" : ""}$${whole(n)}`;
}

export function formatHours(n: number): string {
  return `${isNegativeAfterRounding(n) ? "-" : ""}${whole(n)}`;
}

export function formatMonths(n: number | null): string {
  return n === null ? "No payback" : n.toFixed(1);
}

export function formatPercent(n: number): string {
  return `${isNegativeAfterRounding(n) ? "-" : ""}${whole(n)}%`;
}

export function formatSlotDate(date: string): string {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
