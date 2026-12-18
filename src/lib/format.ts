// Fixed locale so server-rendered numbers do not depend on the host's settings.
const LOCALE = "en-US";

const DASH = "–";

export function formatMoney(cents: number, currency: string, { compact = false } = {}): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 0,
  }).format(cents / 100);
}

export const formatCount = (n: number): string => new Intl.NumberFormat(LOCALE).format(n);

/** ROAS as a multiple ("4.5×"), or a dash when it is undefined. */
export const formatMultiple = (value: number | null): string =>
  value === null ? DASH : `${value.toFixed(1)}×`;

export const formatPercent = (value: number | null): string =>
  value === null ? DASH : new Intl.NumberFormat(LOCALE, { style: "percent" }).format(value);

export const formatOptionalMoney = (cents: number | null, currency: string): string =>
  cents === null ? DASH : formatMoney(cents, currency);
