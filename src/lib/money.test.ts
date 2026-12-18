import { describe, expect, test } from "vitest";
import { decimalToCents } from "./money";

describe("decimalToCents", () => {
  test.each([
    ["0", 0],
    ["0.5", 50],
    ["12.3", 1230],
    ["123.45", 12345],
    ["1.005", null],
    ["19.99", 1999],
    ["1234567.89", 123456789],
    [" 7.10 ", 710],
  ])("%j -> %j", (input, cents) => {
    if (cents === null) expect(() => decimalToCents(input)).toThrow();
    else expect(decimalToCents(input)).toBe(cents);
  });

  test("avoids the float rounding error of multiplying by 100", () => {
    expect(Math.trunc(Number("1.13") * 100)).toBe(112); // the bug this avoids
    expect(decimalToCents("1.13")).toBe(113);
  });

  test.each(["", "-1.00", "1,000.00", "abc", "1e3", ".5"])("rejects %j", (input) => {
    expect(() => decimalToCents(input)).toThrow(/Not a decimal amount/);
  });
});
