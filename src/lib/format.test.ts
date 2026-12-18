import { describe, expect, test } from "vitest";
import {
  formatCount,
  formatMoney,
  formatMultiple,
  formatOptionalMoney,
  formatPercent,
} from "./format";

describe("formatMoney", () => {
  test("whole units from cents", () => {
    expect(formatMoney(1_903_500, "USD")).toBe("$19,035");
    expect(formatMoney(0, "USD")).toBe("$0");
  });

  test("compact for tiles", () => {
    expect(formatMoney(124_973_00, "USD", { compact: true })).toBe("$125K");
    expect(formatMoney(4_200_000_00, "USD", { compact: true })).toBe("$4.2M");
  });

  test("uses the client's currency", () => {
    expect(formatMoney(150_000, "EUR")).toBe("€1,500");
  });
});

describe("ratios", () => {
  test("multiples and percentages", () => {
    expect(formatMultiple(4.456)).toBe("4.5×");
    expect(formatPercent(0.666)).toBe("67%");
    expect(formatCount(12345)).toBe("12,345");
  });

  test("undefined ratios render as a dash, not NaN or Infinity", () => {
    expect(formatMultiple(null)).toBe("–");
    expect(formatPercent(null)).toBe("–");
    expect(formatOptionalMoney(null, "USD")).toBe("–");
  });
});
