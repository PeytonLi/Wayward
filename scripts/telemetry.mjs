import { chromium } from "@playwright/test";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5189 },
  define: {
    "import.meta.env.VITE_SENTRY_DSN": JSON.stringify(
      "https://0123456789abcdef@collector.invalid/42",
    ),
  },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.route("https://collector.invalid/**", (route) =>
    route.fulfill({
      status: 200,
      body: "{}",
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("h1").waitFor();
  const request = page.waitForRequest(
    (r) =>
      r.url().startsWith("https://collector.invalid/") && r.method() === "POST",
    { timeout: 10000 },
  );
  await page.evaluate(() =>
    window.dispatchEvent(
      new ErrorEvent("error", { message: "PRIVATE_FIXTURE_123" }),
    ),
  );
  const body = (await request).postDataBuffer().toString();
  assert(!body.includes("PRIVATE_FIXTURE_123"));
  assert(body.includes("studio-error"));
  console.log("Sanitized Sentry envelope verified locally");
} finally {
  await browser.close();
  await server.close();
}
