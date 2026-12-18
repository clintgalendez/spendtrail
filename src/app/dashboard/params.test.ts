import { describe, expect, test } from "vitest";
import { dashboardHref, parseRange, pickClient } from "./params";

describe("parseRange", () => {
  test.each([
    [{ range: "7" }, 7],
    [{ range: "90" }, 90],
    [{ range: ["7", "90"] }, 7],
    [{}, 30],
    [{ range: "14" }, 30],
    [{ range: "abc" }, 30],
    [{ range: "" }, 30],
  ])("%j -> %d", (params, days) => {
    expect(parseRange(params)).toBe(days);
  });
});

describe("pickClient", () => {
  const clients = [{ id: "a" }, { id: "b" }];

  test("honours a client the user can see", () => {
    expect(pickClient(clients, { client: "b" })).toEqual({ id: "b" });
  });

  test("falls back to the first client for an unknown or missing ID", () => {
    expect(pickClient(clients, { client: "someone-elses" })).toEqual({ id: "a" });
    expect(pickClient(clients, {})).toEqual({ id: "a" });
  });

  test("returns undefined when the user has no clients", () => {
    expect(pickClient([], { client: "a" })).toBeUndefined();
  });
});

test("dashboardHref keeps both parameters", () => {
  expect(dashboardHref(7, "a b")).toBe("/dashboard?range=7&client=a+b");
});
