import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import type { Database } from "@/lib/database.types";
import { lastNDays } from "@/lib/dates";
import { formatCount, formatMoney } from "@/lib/format";
import { fetchAdReport } from "@/lib/report";
import { HARBORVIEW, PEAKFORM, signIn } from "./helpers";

const admin = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } },
);

test("shows the client's KPIs and the per-ad table, matching the attribution report", async ({
  page,
}) => {
  await signIn(page, HARBORVIEW.email);
  await expect(page.getByRole("heading", { level: 1, name: HARBORVIEW.name })).toBeVisible();

  for (const label of [
    "Ad spend",
    "Revenue",
    "Return on ad spend",
    "Sales",
    "Leads",
    "Cost per lead",
    "Calls booked",
    "Show rate",
  ]) {
    await expect(
      page.getByRole("term").filter({ hasText: new RegExp(`^${label}$`) }),
    ).toBeVisible();
  }

  const expected = await fetchAdReport(admin, HARBORVIEW.id, lastNDays(30));
  const table = page.getByRole("table", { name: "Which ads made money" });
  const bodyRows = table.getByRole("row").filter({ has: page.getByRole("rowheader") });
  await expect(bodyRows).toHaveCount(expected.length);

  for (const [i, row] of expected.entries()) {
    const cells = bodyRows.nth(i).getByRole("cell");
    await expect(bodyRows.nth(i).getByRole("rowheader")).toContainText(
      row.ad_name ?? "Unattributed",
    );
    await expect(cells.nth(0)).toHaveText(formatMoney(row.spend_cents, "USD"));
    await expect(cells.nth(1)).toHaveText(formatCount(row.leads));
    await expect(cells.nth(5)).toHaveText(formatCount(row.sales));
    await expect(cells.nth(6)).toHaveText(formatMoney(row.revenue_cents, "USD"));
  }
});

test("switching the date range updates the URL, the current link and the numbers", async ({
  page,
}) => {
  await signIn(page, HARBORVIEW.email);
  const thirty = page
    .getByRole("navigation", { name: "Date range" })
    .getByRole("link", { name: "30 days" });
  await expect(thirty).toHaveAttribute("aria-current", "page");

  await page.getByRole("link", { name: "7 days" }).click();
  await expect(page).toHaveURL(/range=7/);
  await expect(page.getByRole("link", { name: "7 days" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Last 7 days, through yesterday (UTC)")).toBeVisible();

  const week = await fetchAdReport(admin, HARBORVIEW.id, lastNDays(7));
  const spend = week.reduce((sum, r) => sum + r.spend_cents, 0);
  await expect(page.getByRole("definition").first()).toHaveText(
    formatMoney(spend, "USD", { compact: true }),
  );
});

test("an invalid range falls back to 30 days", async ({ page }) => {
  await signIn(page, HARBORVIEW.email);
  await page.goto("/dashboard?range=365");
  await expect(page.getByText("Last 30 days, through yesterday (UTC)")).toBeVisible();
});

test("a client never sees another client's data, even by asking for it in the URL", async ({
  page,
}) => {
  await signIn(page, PEAKFORM.email);
  await expect(page.getByRole("heading", { level: 1, name: PEAKFORM.name })).toBeVisible();
  await expect(page.getByText("Coach intro reel")).toBeVisible();
  await expect(page.getByText("Smile makeover video")).toHaveCount(0);

  await page.goto(`/dashboard?client=${HARBORVIEW.id}`);
  await expect(page.getByRole("heading", { level: 1, name: PEAKFORM.name })).toBeVisible();
  await expect(page.getByText(HARBORVIEW.name)).toHaveCount(0);
  await expect(page.getByText("Smile makeover video")).toHaveCount(0);
  // A single-client user gets no client switcher.
  await expect(page.getByRole("navigation", { name: "Client" })).toHaveCount(0);
});

test("the dashboard works on a phone-sized screen @mobile", async ({ page, isMobile }) => {
  test.skip(!isMobile, "checks the narrow layout");
  await signIn(page, HARBORVIEW.email);
  await expect(page.getByRole("heading", { level: 1, name: HARBORVIEW.name })).toBeVisible();
  const region = page.getByRole("region", { name: "Which ads made money" });
  await expect(region).toBeVisible();
  // The wide table scrolls inside its own region instead of widening the page.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await region.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});
