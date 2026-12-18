export const RANGES = [7, 30, 90] as const;
export type RangeDays = (typeof RANGES)[number];
export const DEFAULT_RANGE: RangeDays = 30;

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Range from `?range=`, falling back to the default for anything unexpected. */
export function parseRange(params: SearchParams): RangeDays {
  const value = Number(first(params.range));
  return RANGES.find((r) => r === value) ?? DEFAULT_RANGE;
}

/**
 * The client from `?client=` if it is one the user can see, else their first client.
 * `clients` comes from a row-level-security query, so an ID outside it is never honoured.
 */
export function pickClient<T extends { id: string }>(
  clients: T[],
  params: SearchParams,
): T | undefined {
  const requested = first(params.client);
  return clients.find((c) => c.id === requested) ?? clients[0];
}

export function dashboardHref(range: RangeDays, clientId: string) {
  return `/dashboard?${new URLSearchParams({ range: String(range), client: clientId })}`;
}
