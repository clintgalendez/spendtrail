import { describe, expect, test } from "vitest";
import { eventSchema } from "./events";

describe("eventSchema", () => {
  test("normalises a lead and turns empty merge fields into null", () => {
    const event = eventSchema.parse({
      type: "lead.created",
      id: "contact_1",
      email: "  Jane@Example.TEST ",
      created_at: "2026-03-01T10:00:00Z",
      ad_id: "",
      utm_source: " facebook ",
    });
    expect(event).toEqual({
      type: "lead.created",
      id: "contact_1",
      email: "jane@example.test",
      name: null,
      created_at: "2026-03-01T10:00:00Z",
      ad_id: null,
      utm_source: "facebook",
      utm_campaign: null,
    });
  });

  test("accepts timestamps with an offset", () => {
    const event = { type: "call.booked", id: "a1", email: "a@example.test" };
    expect(
      eventSchema.safeParse({
        ...event,
        booked_at: "2026-03-01T10:00:00+08:00",
        starts_at: "2026-03-02T10:00:00Z",
      }).success,
    ).toBe(true);
  });

  test.each([
    [{ type: "lead.deleted", id: "x" }, "type"],
    [
      { type: "lead.created", id: "", email: "a@example.test", created_at: "2026-03-01T10:00:00Z" },
      "id",
    ],
    [{ type: "lead.created", id: "x", email: "nope", created_at: "2026-03-01T10:00:00Z" }, "email"],
    [
      { type: "lead.created", id: "x", email: "a@example.test", created_at: "March 1st" },
      "created_at",
    ],
    [
      { type: "call.booked", id: "x", email: "a@example.test", booked_at: "2026-03-01T10:00:00Z" },
      "starts_at",
    ],
    [{ type: "call.status_changed", id: "x", status: "rescheduled" }, "status"],
  ])("rejects %j at %s", (input, path) => {
    const result = eventSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path.join("."))).toContain(path);
  });
});
