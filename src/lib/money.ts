/**
 * Converts a decimal amount string such as "123.45" to integer minor units without
 * floating-point error (123.45 * 100 is 12344.999...). Assumes two-decimal currencies.
 */
export function decimalToCents(amount: string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!match) throw new Error(`Not a decimal amount: ${JSON.stringify(amount)}`);
  const [, whole = "0", fraction = ""] = match;
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
