import { expect, test } from "vitest";

test("local Supabase stack is reachable with the configured keys", async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  expect(url, "run `npm run setup` first").toBeTruthy();

  const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key ?? "" } });
  expect(res.status).toBe(200);
});
