import { describe, expect, test } from "vitest";
import { bearerToken, generateToken, hashToken } from "./tokens";

describe("generateToken", () => {
  test("returns distinct, prefixed, URL-safe tokens with 256 bits of randomness", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^st_[A-Za-z0-9_-]{43}$/);
  });
});

describe("hashToken", () => {
  test("is a stable SHA-256 hex digest", () => {
    expect(hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("bearerToken", () => {
  test.each([
    ["Bearer st_abc", "st_abc"],
    ["bearer   st_abc", "st_abc"],
    [null, null],
    ["", null],
    ["Basic dXNlcjpwYXNz", null],
    ["Bearer", null],
    ["Bearer a b", null],
  ])("%j -> %j", (header, expected) => {
    expect(bearerToken(header)).toBe(expected);
  });
});
