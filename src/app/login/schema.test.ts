import { describe, expect, test } from "vitest";
import { credentialsSchema } from "./schema";

describe("credentialsSchema", () => {
  test("normalises the email", () => {
    const parsed = credentialsSchema.parse({ email: "  Owner@Example.TEST ", password: "pw" });
    expect(parsed.email).toBe("owner@example.test");
  });

  test.each([
    [{ email: "", password: "pw" }, "Enter a valid email address."],
    [{ email: "not-an-email", password: "pw" }, "Enter a valid email address."],
    [{ email: "a@example.test", password: "" }, "Enter your password."],
    [{ email: "a@example.test" }, "Invalid input: expected string, received undefined"],
  ])("rejects %j", (input, message) => {
    const result = credentialsSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});
