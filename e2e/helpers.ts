import { expect, type Page } from "@playwright/test";

export const PASSWORD = "spendtrail-demo";
export const HARBORVIEW = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Harborview Dental Studio",
  email: "owner@harborview.test",
};
export const PEAKFORM = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Peakform Coaching",
  email: "owner@peakform.test",
};

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}
