import { expect, test } from "vitest";
import { isProtected } from "./proxy";

test.each([
  ["/dashboard", true],
  ["/dashboard/settings", true],
  ["/account/password", true],
  ["/account", true],
  ["/login", false],
  ["/auth/confirm", false],
  ["/accounts", false],
  ["/dashboards", false],
])("%s protected: %s", (path, expected) => {
  expect(isProtected(path)).toBe(expected);
});
