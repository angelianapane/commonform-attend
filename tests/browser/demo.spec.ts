import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("the static demo has independent tab state and works without network writes", async ({
  context,
}) => {
  const assets = new Map([
    ["/", ["index.html", "text/html"]],
    ["/styles.css", ["styles.css", "text/css"]],
    ["/demo.js", ["demo.js", "application/javascript"]],
  ]);
  const config = JSON.parse(await readFile("demo/vercel.json", "utf8"));
  const server = createServer(async (req, res) => {
    const item = assets.get(req.url ?? "");
    if (req.method !== "GET" || !item) {
      res.writeHead(404).end();
      return;
    }
    for (const { key, value } of config.headers[0].headers)
      res.setHeader(key, value);
    res.setHeader("Content-Type", item[1]);
    res.end(await readFile("demo/" + item[0]));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string")
      throw Error("Demo server unavailable");
    const url = "http://127.0.0.1:" + address.port;
    const first = await context.newPage();
    const second = await context.newPage();
    const response = await first.goto(url);
    await second.goto(url);
    expect(response?.headers()["permissions-policy"]).toBe(
      "camera=(), geolocation=(), microphone=()",
    );
    expect(response?.headers()["content-security-policy"]).toContain(
      "default-src 'none'",
    );
    await context.setOffline(true);
    await first.getByLabel("Work arrangement").selectOption("Remote");
    await first.getByRole("button", { name: "Clock in" }).click();
    await expect(first.getByText("Arden Reed (you)")).toBeVisible();
    await expect(second.getByText("Arden Reed (you)")).toHaveCount(0);
    await first.getByLabel("Work arrangement").selectOption("Field");
    await first.getByRole("button", { name: "Clock out" }).click();
    await expect(
      first.getByRole("cell", { name: "Remote → Field" }),
    ).toBeVisible();
    await first.getByRole("button", { name: "Reset demo" }).click();
    await expect(first.getByText("Arden Reed (you)")).toHaveCount(0);
    expect(await context.cookies(url)).toEqual([]);
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
