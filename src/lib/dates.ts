const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/**
 * The `days` whole UTC days ending yesterday, as inclusive ISO dates. Today is left
 * out because its numbers are still moving (this matches Ads Manager's "last N days").
 */
export function lastNDays(days: number, now = new Date()): { from: string; to: string } {
  const to = new Date(now);
  to.setUTCDate(to.getUTCDate() - 1);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  return { from: isoDate(from), to: isoDate(to) };
}
