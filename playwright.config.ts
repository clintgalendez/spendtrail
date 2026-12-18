import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Tests read the local Supabase keys written by `npm run setup`.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const port = 3100;

export default defineConfig({
  testDir: "e2e",
  // The suite signs in as the shared seeded demo users; one worker keeps sessions independent.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: {
    // Tests run against a production build, the same artefact that ships.
    command: `npm run build && npx next start --port ${port}`,
    url: `http://localhost:${port}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
