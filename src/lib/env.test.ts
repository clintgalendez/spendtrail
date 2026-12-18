import { describe, expect, test } from "vitest";
import { z } from "zod";
import { parseEnv } from "./env";

const schema = z.object({ API_URL: z.url(), API_KEY: z.string().min(1) });

describe("parseEnv", () => {
  test("returns typed values when every variable is valid", () => {
    const env = parseEnv(schema, { API_URL: "http://localhost:54321", API_KEY: "k", OTHER: "x" });
    expect(env).toEqual({ API_URL: "http://localhost:54321", API_KEY: "k" });
  });

  test("names every missing or malformed variable", () => {
    expect(() => parseEnv(schema, { API_URL: "not a url" })).toThrow(
      /Invalid environment variables: API_URL \(.+\), API_KEY \(.+\)/,
    );
  });

  test("never includes the rejected value in the error", () => {
    expect(() => parseEnv(schema, { API_URL: "secret-looking-value", API_KEY: "" })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("secret-looking-value") }),
    );
  });

  test("treats empty values as unset, so optional variables can be left blank", () => {
    const withOptional = schema.extend({ CRON_SECRET: z.string().min(16).optional() });
    const env = parseEnv(withOptional, {
      API_URL: "http://localhost",
      API_KEY: "k",
      CRON_SECRET: "",
    });
    expect(env.CRON_SECRET).toBeUndefined();
    expect(() => parseEnv(schema, { API_URL: "http://localhost", API_KEY: "" })).toThrow(/API_KEY/);
  });
});
