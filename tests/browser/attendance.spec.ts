import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
test.beforeAll(() => {
  if (process.env.TEST_DATABASE !== "synthetic")
    throw Error("Use a dedicated synthetic database");
});
async function signIn(p: Page, email = "owner@alder.example") {
  await p.goto("/");
  await p.getByLabel("Email", { exact: true }).fill(email);
  await p
    .getByLabel("Password", { exact: true })
    .fill(process.env.DEMO_PASSWORD!);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    p.getByRole("heading", { name: "Attendance overview" }),
  ).toBeVisible();
}
async function capture(p: Page, name: string) {
  if (process.env.CAPTURE_SCREENSHOTS === "1") {
    await mkdir("docs/screenshots", { recursive: true });
    await p.screenshot({
      path: "docs/screenshots/" + name + ".png",
      fullPage: true,
    });
  }
}
test("desktop dashboard, accessible navigation, printable report and CSV", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await signIn(page);
  await page.goto("/");
  await capture(page, "dashboard");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations.map((v) => v.id),
  ).toEqual([]);
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Period", exact: true })
    .selectOption("month");
  await page
    .getByLabel("Date within period")
    .fill(new Date(Date.now() - 86400000).toISOString().slice(0, 10));
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByRole("table").first()).toBeVisible();
  await capture(page, "report");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/attendance.*csv/);
  await page.getByRole("link", { name: "Printable report" }).click();
  await expect(
    page.getByRole("heading", { name: "Attendance report" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Print report" }),
  ).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(
    page.getByRole("button", { name: "Print report", includeHidden: true }),
  ).toBeHidden();
});
test("employee mobile layout, Indonesian localisation and privacy defaults", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "member4@alder.example");
  await page.getByRole("button", { name: "Bahasa Indonesia" }).click();
  await expect(
    page.getByRole("heading", { name: "Ringkasan kehadiran" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(await page.getByRole("link", { name: "Pengaturan" }).count()).toBe(0);
  await capture(page, "employee-mobile");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations.map((v) => v.id),
  ).toEqual([]);
});
test("onboard, configure policy, invite, activate, clock in and clock out", async ({
  page,
  browser,
}) => {
  await page.goto("/?screen=register");
  const email = randomUUID() + "@example.test",
    password = "Test-" + randomUUID();
  await page.getByLabel("Organisation name").fill("Paper Studio");
  await page.getByLabel("Your name").fill("Studio Owner");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: false }).fill(password);
  await page
    .getByLabel("Registration key from your host")
    .fill(process.env.REGISTRATION_KEY!);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Arrival grace (minutes)").fill("8");
  await page.getByRole("button", { name: "Save policy" }).click();
  await expect(page.getByLabel("Arrival grace (minutes)")).toHaveValue("8");
  await page.getByRole("link", { name: "People", exact: true }).click();
  await page.getByLabel("Full name").first().fill("Sky Reed");
  await page
    .getByLabel("Email", { exact: true })
    .fill(randomUUID() + "@example.test");
  await page.getByRole("button", { name: "Create invitation" }).click();
  const code = await page.locator("code").innerText();
  const ctx = await browser.newContext({ baseURL: process.env.APP_ORIGIN });
  const emp = await ctx.newPage();
  await emp.goto("/?screen=activate");
  await emp.getByLabel("Invitation code").fill(code);
  await emp.getByLabel("Password", { exact: false }).fill(password);
  await emp.getByRole("button", { name: "Activate account" }).click();
  await emp.getByLabel("Work arrangement").selectOption("remote");
  await emp.getByRole("button", { name: "Clock in", exact: true }).click();
  await expect(
    emp.getByRole("heading", { name: "You’re clocked in" }),
  ).toBeVisible();
  await emp.getByRole("button", { name: "Clock out", exact: true }).click();
  await expect(
    emp.getByRole("heading", { name: "Day complete" }),
  ).toBeVisible();
  await emp.getByRole("link", { name: "My history" }).click();
  await expect(emp.getByRole("cell", { name: "Sky Reed" })).toBeVisible();
  await ctx.close();
});
test("sign-out revokes access and unsigned export requires authentication", async ({
  page,
  request,
}) => {
  expect((await request.get("/export")).status()).toBe(401);
  await signIn(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
});
