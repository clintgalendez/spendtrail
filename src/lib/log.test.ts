import { afterEach, expect, test, vi } from "vitest";
import { log } from "./log";

afterEach(() => vi.restoreAllMocks());

test("writes one JSON object per line with level, time, message and fields", () => {
  const out = vi.spyOn(console, "log").mockImplementation(() => {});
  log.info("payment recorded", { clientId: "c1", amountCents: 5000 });

  const entry = JSON.parse(out.mock.calls[0]![0] as string);
  expect(entry).toMatchObject({
    level: "info",
    msg: "payment recorded",
    clientId: "c1",
    amountCents: 5000,
  });
  expect(new Date(entry.time).toISOString()).toBe(entry.time);
});

test("sends warnings and errors to stderr and serialises Error objects", () => {
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  log.error("sync failed", { err: new TypeError("boom") });

  const entry = JSON.parse(err.mock.calls[0]![0] as string);
  expect(entry.level).toBe("error");
  expect(entry.err).toMatchObject({ name: "TypeError", message: "boom" });
  expect(entry.err.stack).toContain("TypeError: boom");
});
