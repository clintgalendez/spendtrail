import { describe, expect, test } from "vitest";
import { derivedMetrics, ratio, sumRows, type AdReportRow } from "./report";

const row = (overrides: Partial<AdReportRow>): AdReportRow => ({
  ad_id: "ad",
  ad_name: "Ad",
  campaign_name: "Campaign",
  spend_cents: 0,
  leads: 0,
  calls_booked: 0,
  calls_showed: 0,
  sales: 0,
  revenue_cents: 0,
  ...overrides,
});

describe("sumRows", () => {
  test("adds every metric across ads and the unattributed row", () => {
    const totals = sumRows([
      row({
        spend_cents: 1000,
        leads: 4,
        calls_booked: 2,
        calls_showed: 1,
        sales: 1,
        revenue_cents: 5000,
      }),
      row({ ad_id: null, leads: 1, sales: 1, revenue_cents: 2000 }),
    ]);
    expect(totals).toEqual({
      spend_cents: 1000,
      leads: 5,
      calls_booked: 2,
      calls_showed: 1,
      sales: 2,
      revenue_cents: 7000,
    });
  });

  test("returns zeros for an empty report", () => {
    expect(sumRows([])).toEqual(sumRows([row({})]));
  });
});

describe("ratio", () => {
  test("divides", () => expect(ratio(3, 4)).toBe(0.75));
  test("is null rather than Infinity or NaN when the denominator is zero", () => {
    expect(ratio(5, 0)).toBeNull();
    expect(ratio(0, 0)).toBeNull();
  });
});

describe("derivedMetrics", () => {
  test("computes ROAS, costs and rates", () => {
    const m = derivedMetrics({
      spend_cents: 10_000,
      leads: 20,
      calls_booked: 8,
      calls_showed: 6,
      sales: 3,
      revenue_cents: 45_000,
    });
    expect(m).toEqual({
      roas: 4.5,
      costPerLeadCents: 500,
      costPerCallCents: 1250,
      showRate: 0.75,
      closeRate: 0.5,
    });
  });

  test("revenue with no spend has no ROAS instead of an infinite one", () => {
    const m = derivedMetrics({
      spend_cents: 0,
      leads: 0,
      calls_booked: 0,
      calls_showed: 0,
      sales: 1,
      revenue_cents: 5000,
    });
    expect(m.roas).toBeNull();
    expect(m.costPerLeadCents).toBeNull();
    expect(m.showRate).toBeNull();
    expect(m.closeRate).toBeNull();
  });
});
