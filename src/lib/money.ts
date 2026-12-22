const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usdWholeFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Converts a dollar number or numeric string into exact integer cents.
 */
export function toCents(value: unknown): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON * Math.sign(value)) * 100);
  }
  if (typeof value === "string") {
    const cleaned = value.trim().replace(/[$,\s]/g, "");
    if (!cleaned) return 0;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return 0;
    return Math.round((parsed + Number.EPSILON * Math.sign(parsed)) * 100);
  }
  return 0;
}

/**
 * Formats integer cents as a USD currency string (e.g. "$35.00", "-$10.81").
 */
export function formatCents(
  cents: number,
  opts?: { showSign?: boolean; compact?: boolean }
): string {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  const normalized = Object.is(safe, -0) ? 0 : safe;
  const absFormatted = opts?.compact
    ? usdWholeFormatter.format(Math.abs(normalized) / 100)
    : usdFormatter.format(Math.abs(normalized) / 100);

  if (normalized < 0) return `-${absFormatted}`;
  if (opts?.showSign && normalized > 0) return `+${absFormatted}`;
  return absFormatted;
}
