import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { HARBORVIEW, signIn } from "./helpers";

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.map((n) => n.target.join(" ")) }));
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    test("login page has no serious accessibility violations @mobile", async ({ page }) => {
      await page.goto("/login");
      expect(await seriousViolations(page)).toEqual([]);

      // Including the error state.
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.getByText("Enter a valid email address.")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });

    test("dashboard has no serious accessibility violations @mobile", async ({ page }) => {
      await signIn(page, HARBORVIEW.email);
      await expect(page.getByRole("table")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });
  });
}
