import { expect, test } from "vitest";
import { lastNDays } from "./dates";

test("ends yesterday and includes both ends", () => {
  expect(lastNDays(7, new Date("2026-03-08T00:30:00Z"))).toEqual({
    from: "2026-03-01",
    to: "2026-03-07",
  });
  expect(lastNDays(1, new Date("2026-03-08T23:59:00Z"))).toEqual({
    from: "2026-03-07",
    to: "2026-03-07",
  });
});

test("crosses month, year and leap-day boundaries", () => {
  expect(lastNDays(7, new Date("2026-01-03T12:00:00Z"))).toEqual({
    from: "2025-12-27",
    to: "2026-01-02",
  });
  expect(lastNDays(2, new Date("2028-03-01T00:00:00Z"))).toEqual({
    from: "2028-02-28",
    to: "2028-02-29",
  });
});
