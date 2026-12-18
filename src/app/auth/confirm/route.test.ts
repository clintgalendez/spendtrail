import { expect, test, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
const { safeNext } = await import("./route");

const origin = "https://app.example.test";

test.each([
  ["/account/password", "/account/password"],
  ["/dashboard?range=7", "/dashboard?range=7"],
  [null, "/dashboard"],
  ["", "/dashboard"],
  ["https://evil.example/phish", "/dashboard"],
  ["//evil.example/phish", "/dashboard"],
  ["/\\evil.example", "/dashboard"],
  ["javascript:alert(1)", "/dashboard"],
])("safeNext(%j) -> %j", (next, expected) => {
  expect(safeNext(next, origin)).toBe(expected);
});
