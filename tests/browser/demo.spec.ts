import { createServer, type Server } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { extname } from "node:path";
import { pathToFileURL } from "node:url";
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The static showroom in demo/ is served exactly as Vercel serves it: the same
// files and the response headers from demo/vercel.json. No database is used.
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};
let server: Server;
let base = "";

test.beforeAll(async () => {
  const config = JSON.parse(await readFile("demo/vercel.json", "utf8"));
  const files = new Set((await readdir("demo")).filter((f) => types[extname(f)]));
  server = createServer(async (req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    const file = path === "/" ? "index.html" : path.slice(1);
    if (req.method !== "GET" || !files.has(file)) {
      res.writeHead(404).end();
      return;
    }
    for (const { key, value } of config.headers[0].headers) res.setHeader(key, value);
    res.setHeader("Content-Type", types[extname(file)]);
    res.end(await readFile("demo/" + file));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Demo server unavailable");
  base = "http://127.0.0.1:" + address.port + "/";
});
test.afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

/** Records console errors, page errors, off-origin requests and device API use. */
async function watch(context: BrowserContext) {
  const problems: string[] = [];
  await context.addInitScript(() => {
    const w = window as unknown as { __deviceCalls: string[] };
    w.__deviceCalls = [];
    const note = (name: string) => () => {
      w.__deviceCalls.push(name);
      return Promise.reject(new Error("blocked in test"));
    };
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = note("getUserMedia");
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition = note("getCurrentPosition") as never;
      navigator.geolocation.watchPosition = note("watchPosition") as never;
    }
    window.print = () => w.__deviceCalls.push("print");
  });
  context.on("page", (page) => attach(page, problems));
  return problems;
}
function attach(page: Page, problems: string[]) {
  page.on("console", (m) => m.type() === "error" && problems.push("console: " + m.text()));
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  page.on("request", (r) => {
    const url = r.url();
    if (!url.startsWith(base) && !url.startsWith("blob:")) problems.push("request: " + url);
  });
}
const deviceCalls = (page: Page) => page.evaluate(() => (window as unknown as { __deviceCalls: string[] }).__deviceCalls);
const kpi = (page: Page, label: string) => page.locator(".kpi", { has: page.locator(".kpi-label", { hasText: new RegExp("^" + label + "$") }) }).locator(".kpi-value");
const nav = (page: Page) => page.getByRole("navigation", { name: "Workspace" });

test("demo headers and source keep the showroom static and private", async ({ context }) => {
  const problems = await watch(context);
  const page = await context.newPage();
  const response = await page.goto(base);
  const headers = response!.headers();
  const csp = headers["content-security-policy"];
  expect(csp).toContain("default-src 'none'");
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toMatch(/unsafe-|connect-src|https?:|\*/);
  for (const feature of ["camera=()", "geolocation=()", "microphone=()"]) expect(headers["permissions-policy"]).toContain(feature);
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Time matters.");
  await expect(page.getByText("AGPL-3.0-only").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Known alpha limitations" })).toBeVisible();

  const config = JSON.parse(await readFile("demo/vercel.json", "utf8"));
  expect(Object.keys(config).sort()).toEqual(["framework", "headers"]);
  for (const file of (await readdir("demo")).filter((f) => f.endsWith(".js") || f.endsWith(".html"))) {
    const source = await readFile("demo/" + file, "utf8");
    expect(source, file).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|getUserMedia|geolocation\.|serviceWorker|\beval\(|new Function|\.innerHTML\s*=|insertAdjacentHTML|<script>|\sstyle=/);
    expect(source, file).not.toMatch(/@(?!alder\.example)[a-z0-9-]+\.[a-z]{2,}/i);
  }

  // Exercise the main flows, then confirm nothing left the tab.
  await page.goto(base + "#attendance");
  await page.getByRole("button", { name: "Clock in" }).click();
  await page.goto(base + "#reports");
  await page.goto(base + "#settings");
  await expect(page.getByText("This showroom never requests camera, microphone or location access.", { exact: false })).toBeVisible();
  expect(await deviceCalls(page)).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(problems).toEqual([]);
});

test("navigation, the #sample deep link and the collapsible sidebar", async ({ context }) => {
  const problems = await watch(context);
  const page = await context.newPage();
  await page.goto(base + "#sample");
  await expect(page.getByRole("heading", { level: 1, name: "Attendance register" })).toBeFocused();
  await expect(nav(page).getByRole("link", { name: "Attendance register" })).toHaveAttribute("aria-current", "page");

  const views: [string, string][] = [
    ["Overview", "Attendance overview"],
    ["My attendance", "My attendance"],
    ["Employees", "Employees"],
    ["Attendance register", "Attendance register"],
    ["Requests", "Requests"],
    ["Reports", "Reports"],
    ["Settings", "Settings"],
  ];
  for (const [link, heading] of views) {
    await nav(page).getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(link));
  }

  const collapse = page.getByRole("button", { name: "Collapse sidebar" });
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  await collapse.click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
  await expect(nav(page).getByRole("link", { name: "Reports" })).toBeVisible();
  await page.getByRole("button", { name: "Expand sidebar" }).click();

  await page.getByRole("link", { name: "Product page" }).click();
  await page.getByRole("link", { name: "Launch interactive demo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Attendance overview" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("clocking in and out updates every related view", async ({ context }) => {
  const problems = await watch(context);
  const page = await context.newPage();
  await page.goto(base + "#overview");
  const before = Number(await kpi(page, "Checked in today").textContent());

  await nav(page).getByRole("link", { name: "My attendance" }).click();
  await expect(page.getByRole("heading", { name: "Ready to clock in?" })).toBeVisible();
  await page.getByLabel("Work arrangement", { exact: true }).selectOption("remote");
  await expect(page.getByLabel("Office (if applicable)")).toBeDisabled();
  await page.getByRole("button", { name: "Clock in" }).click();
  await expect(page.getByRole("heading", { name: "You’re clocked in" })).toBeVisible();
  await expect(page.getByText(/Session \dh \d\dm/)).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Clocked in at" })).toBeVisible();

  await nav(page).getByRole("link", { name: "Overview" }).click();
  await expect(kpi(page, "Checked in today")).toHaveText(String(before + 1));
  await nav(page).getByRole("link", { name: "Attendance register" }).click();
  const row = page.getByRole("row", { name: /Rowan Vale/ });
  await expect(row).toContainText("Remote");
  await expect(row).toContainText(/Clocked in|Late/);
  await expect(row.getByRole("cell").nth(2)).toHaveText("—");

  await nav(page).getByRole("link", { name: "My attendance" }).click();
  await page.getByLabel("Work arrangement at clock-out").selectOption("field");
  await page.getByRole("button", { name: "Clock out" }).click();
  await expect(page.getByRole("heading", { name: "Day complete" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Clock in" })).toHaveCount(0);
  await nav(page).getByRole("link", { name: "Attendance register" }).click();
  await expect(page.getByRole("row", { name: /Rowan Vale/ })).toContainText("Remote → Field");

  // Register filters work on the same data.
  await page.getByLabel("Search").fill("Rowan");
  await expect(page.getByRole("status").filter({ hasText: "1 shown" })).toBeVisible();
  await page.getByLabel("Search").fill("");
  await page.getByLabel("Work arrangement").selectOption("field");
  for (const text of await page.locator("tbody tr").allTextContents()) expect(text).toContain("Field");
  await page.getByRole("button", { name: /Details for Rowan Vale/ }).click();
  const dialog = page.getByRole("dialog", { name: "Attendance record" });
  await expect(dialog).toContainText("No photo or location collected");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("requests are reviewed with immediate, consistent updates", async ({ context }) => {
  const problems = await watch(context);
  const page = await context.newPage();
  await page.goto(base + "#overview");
  await expect(kpi(page, "On leave today")).toHaveText("0");
  await expect(kpi(page, "Pending requests")).toHaveText("4");

  await nav(page).getByRole("link", { name: /Requests/ }).click();
  await page.getByRole("button", { name: "Approve request from Aster Finch" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Approved the request from Aster Finch" })).toBeVisible();
  await page.getByRole("button", { name: "Decline request from Tess Linden" }).click();
  await page.getByRole("button", { name: "Approve request from Eden Moss" }).click();
  await page.getByRole("radio", { name: "Pending" }).check();
  await expect(page.getByRole("status").filter({ hasText: "1 shown" })).toBeVisible();

  await nav(page).getByRole("link", { name: "Overview" }).click();
  await expect(kpi(page, "On leave today")).toHaveText("1");
  await expect(kpi(page, "Pending requests")).toHaveText("1");
  await expect(nav(page).getByRole("link", { name: /Requests/ })).toContainText("1");

  // Reviewers cannot decide their own requests.
  await nav(page).getByRole("link", { name: /Requests/ }).click();
  await page.getByRole("button", { name: "Request leave" }).click();
  const form = page.getByRole("dialog", { name: "Request leave" });
  await form.getByRole("button", { name: "Submit leave" }).click();
  await expect(form.getByRole("alert")).toHaveText("Check the fields and try again.");
  await form.getByLabel("Reason (avoid sensitive details)").fill("Synthetic planning day.");
  await form.getByRole("button", { name: "Submit leave" }).click();
  await expect(form).toHaveCount(0);
  await expect(page.locator(".request").filter({ hasText: "Rowan Vale" })).toContainText("Awaiting another reviewer");
  await expect(page.getByRole("button", { name: "Approve request from Rowan Vale" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("role switching limits views and data to the employee", async ({ context }) => {
  const problems = await watch(context);
  const page = await context.newPage();
  await page.goto(base + "#overview");
  await page.getByRole("radio", { name: "Employee" }).check();
  await expect(page.getByRole("status").filter({ hasText: "Now viewing as Arden Reed (Employee)" })).toBeVisible();
  for (const hidden of ["Employees", "Attendance register", "Settings"]) await expect(nav(page).getByRole("link", { name: hidden })).toHaveCount(0);
  await expect(nav(page).getByRole("link", { name: "My attendance" })).toBeVisible();

  await page.goto(base + "#people");
  await expect(page.getByRole("heading", { name: "This view is for administrators" })).toBeVisible();

  // An employee leave request that exceeds the allowance is refused on review.
  await page.goto(base + "#requests");
  await page.getByRole("button", { name: "Request leave" }).click();
  const year = new Date().getFullYear() + 1;
  const form = page.getByRole("dialog", { name: "Request leave" });
  await form.getByLabel("First day").fill(`${year}-01-02`);
  await form.getByLabel("Last day").fill(`${year}-01-14`);
  await form.getByLabel("Reason (avoid sensitive details)").fill("Long synthetic trip.");
  await form.getByRole("button", { name: "Submit leave" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Leave request submitted for review." })).toBeVisible();

  await page.goto(base + "#attendance");
  await page.getByRole("button", { name: "Clock in" }).click();
  await expect(page.getByRole("heading", { name: "You’re clocked in" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.goto(base + "#reports");
  await page.getByRole("radio", { name: "Monthly" }).check();
  await page.getByRole("button", { name: "Export CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv.startsWith("\uFEFF")).toBe(true);
  const lines = csv.slice(1).trim().split("\r\n");
  expect(lines[0]).toBe('"Work date","Person","Department","Clock in (UTC)","Clock out (UTC)","Arrival mode","Departure mode","Net minutes","Late","Early"');
  expect(lines.length).toBeGreaterThan(1);
  for (const line of lines.slice(1)) expect(line).toContain('"Arden Reed"');

  await page.getByRole("radio", { name: "Administrator" }).check();
  await page.getByRole("link", { name: /Requests/ }).click();
  await page.getByRole("button", { name: "Approve request from Arden Reed" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Leave overlaps or exceeds the annual allowance." })).toBeVisible();
  expect(problems).toEqual([]);
});

test("language switching translates the interface completely", async ({ context }) => {
  const problems = await watch(context);
  const { ID } = await import(pathToFileURL(process.cwd() + "/demo/i18n.js").href);
  const source = await readFile("demo/demo.js", "utf8");
  const keys = [...source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
  const missing = [...new Set(keys)].filter((k) => !(k in ID));
  expect(missing).toEqual([]);

  const page = await context.newPage();
  await page.goto(base + "#overview");
  await page.getByRole("radio", { name: "Bahasa Indonesia" }).check();
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ringkasan kehadiran");
  await expect(page.getByRole("navigation", { name: "Ruang kerja" }).getByRole("link", { name: "Daftar kehadiran" })).toBeVisible();
  await page.getByRole("navigation", { name: "Ruang kerja" }).getByRole("link", { name: "Kehadiran saya" }).click();
  await expect(page.getByRole("button", { name: "Masuk", exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "English" }).check();
  await expect(page.getByRole("button", { name: "Clock in", exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});

test("reset and reload restore the sample, and tabs stay isolated", async ({ context }) => {
  const problems = await watch(context);
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto(base + "#attendance");
  await second.goto(base + "#attendance");
  await first.getByRole("button", { name: "Clock in" }).click();
  await expect(first.getByRole("heading", { name: "You’re clocked in" })).toBeVisible();
  await expect(second.getByRole("heading", { name: "Ready to clock in?" })).toBeVisible();

  await first.goto(base + "#requests");
  await first.getByRole("button", { name: "Approve request from Aster Finch" }).click();
  await first.getByRole("radio", { name: "Bahasa Indonesia" }).check();
  await first.getByRole("button", { name: "Atur ulang demo" }).click();
  await expect(first.getByRole("status").filter({ hasText: "Demo diatur ulang" })).toBeVisible();
  await expect(first.getByRole("button", { name: "Setujui pengajuan dari Aster Finch" })).toBeVisible();
  await first.getByRole("radio", { name: "English" }).check();
  await first.goto(base + "#attendance");
  await expect(first.getByRole("heading", { name: "Ready to clock in?" })).toBeVisible();

  await first.getByRole("button", { name: "Clock in" }).click();
  await first.reload();
  await expect(first.getByRole("heading", { name: "Ready to clock in?" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("reports print a sample register and charts have table alternatives", async ({ context }) => {
  const problems = await watch(context);
  const page = await context.newPage();
  await page.goto(base + "#reports");
  const sessions = Number(await kpi(page, "Sessions").textContent());
  await page.getByLabel("Department", { exact: true }).selectOption("design");
  expect(Number(await kpi(page, "Sessions").textContent())).toBeLessThanOrEqual(sessions);
  await page.getByRole("radio", { name: "Daily" }).check();
  await expect(page.getByRole("img", { name: /Net hours by department/ })).toBeVisible();
  await page.getByRole("radio", { name: "Weekly" }).check();
  await page.getByText("Show data as a table").click();
  await expect(page.locator(".chart-table table tbody tr")).toHaveCount(7);
  await page.getByRole("button", { name: "Print register" }).click();
  expect(await deviceCalls(page)).toEqual(["print"]);
  await expect(page.locator("#print-area")).toContainText("Attendance report · Alder Studio");
  await expect(page.locator("#print-area")).toContainText("fictional");
  expect(problems).toEqual([]);
});

test("mobile navigation and layout at 375 pixels", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const problems = await watch(context);
  const page = await context.newPage();
  for (const route of ["intro", "overview", "attendance", "people", "sample", "requests", "reports", "settings"]) {
    await page.goto(base + "#" + route);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), route).toBeLessThanOrEqual(0);
  }
  await page.goto(base + "#overview");
  const menu = page.getByRole("button", { name: "Open menu" });
  await expect(nav(page)).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(nav(page).getByRole("link", { name: "Overview" })).toBeFocused();
  await expect(nav(page).getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(nav(page)).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await nav(page).getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
  await expect(nav(page)).toBeHidden();
  expect(problems).toEqual([]);
  await context.close();
});

test("axe finds no WCAG 2.1 A or AA violations", async ({ browser }) => {
  for (const width of [1440, 375]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    for (const route of ["intro", "overview", "attendance", "people", "register", "requests", "reports", "settings"]) {
      await page.goto(base + "#" + route);
      await page.waitForTimeout(250);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => `${width} ${route}: ${v.id} ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    }
    await page.goto(base + "#people");
    await page.getByRole("button", { name: /View details for/ }).first().click();
    await page.waitForTimeout(250);
    const dialog = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(dialog.violations.map((v) => v.id)).toEqual([]);
    await context.close();
  }
});
