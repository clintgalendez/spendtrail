import { expect, test } from "vitest";
import { syncWindow } from "./sync";

test("the sync window is the seven days ending yesterday in UTC", () => {
  expect(syncWindow(new Date("2026-03-08T00:30:00Z"))).toEqual({
    since: "2026-03-01",
    until: "2026-03-07",
  });
});

test("the window crosses month and year boundaries", () => {
  expect(syncWindow(new Date("2026-01-03T12:00:00Z"))).toEqual({
    since: "2025-12-27",
    until: "2026-01-02",
  });
});
