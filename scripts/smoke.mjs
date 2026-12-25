import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const context = await browser.newContext();
  // Deliberately disabling WebGL below must not send a real incident.
  await context.route(/\.ingest(?:\.[a-z]+)?\.sentry\.io\//, (route) =>
    route.fulfill({ status: 200, body: "{}" }),
  );
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text().slice(0, 180));
  });
  p.setDefaultTimeout(10000);
  const site = process.env.WAYWARD_URL || "http://127.0.0.1:5173/";
  await p.goto(site);
  await p.locator("canvas").waitFor();
  await p.getByText("Convex live", { exact: true }).waitFor();
  if (process.env.WAYWARD_SHOTS) await p.screenshot({ path: "desktop.png" });
  console.log(
    await p
      .locator("body")
      .innerText()
      .then((s) => s.slice(0, 130)),
  );
  const click = async (name) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.getByText("Hear the visitor").click();
  await p.locator(".visitor audio").evaluate(async (a) => {
    await a.play();
    a.pause();
  });
  await click("Replay");
  await p.getByRole("button", { name: "Replay", exact: true }).waitFor();
  await click("Eye level");
  await p.locator(".sign").waitFor();
  if (process.env.WAYWARD_SHOTS) {
    await p.locator(".scene").scrollIntoViewIfNeeded();
    await p.locator(".scene").screenshot({ path: "eye.png" });
  }
  await click("Map");
  await p.locator("svg[role=img]").waitFor();
  const second = await context.newPage();
  await second.goto(p.url());
  await p.bringToFront();
  await p
    .getByText(/Repaired/)
    .first()
    .click();
  await p.getByText("3/3 arrived", { exact: true }).waitFor();
  await second
    .getByText("3/3 arrived", { exact: true })
    .waitFor({ timeout: 7000 });
  await click("Show before");
  await p.locator("mark").waitFor();
  await p
    .getByText(/East closed/)
    .first()
    .click();
  await p.getByText("0/3 arrived", { exact: true }).waitFor();
  const guest = await browser.newPage();
  await guest.goto(p.url());
  await guest.getByText("1/3 arrived", { exact: true }).waitFor();
  await guest.goto(p.url() + "?sample=C");
  await guest.getByText("0/3 arrived", { exact: true }).waitFor();
  assert.equal(
    await guest.getByText("Test directions", { exact: true }).count(),
    0,
  );
  await guest.close();
  if (!process.env.WAYWARD_URL) {
    const response = await p.request.post(p.url() + "speech", {
      data: "invalid",
    });
    assert([503, 403].includes(response.status()));
  }
  await p.reload();
  await p.getByText("0/3 arrived", { exact: true }).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator("canvas").waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Reset demo");
  await p.getByText("1/3 arrived", { exact: true }).waitFor();
  if (process.env.WAYWARD_SHOTS) await p.screenshot({ path: "phone.png" });
  await second
    .getByText("1/3 arrived", { exact: true })
    .waitFor({ timeout: 4000 });
  await p.getByText("Voice & transcript").click();
  await click("Load recorded directions");
  await p.locator(".word").last().click();
  await p.waitForFunction(
    () => document.querySelector("#directions audio")?.currentTime > 7.7,
  );
  await p.locator("#directions audio").evaluate((a) => a.pause());
  await p.getByText("Use in draft").waitFor();
  await p.getByLabel("Directions transcript").fill("Turn at the desk");
  await p.getByText(/Check the corridor/).waitFor();
  await click("Sample text");
  await click("Use in draft");
  await p
    .getByText(/Both closed/)
    .first()
    .click();
  await p.getByRole("button", { name: /Step-free/ }).click();
  await p.getByText(/No confirmed route/).waitFor();
  await click("Reset demo");
  await click("Apply & retest");
  await p.getByText("3/3 arrived", { exact: true }).waitFor();
  await p.getByText("1 → 3 arrivals").waitFor();
  await click("Reset demo");
  await p.getByText("Sign in with WorkOS").waitFor();
  const fallback = await context.newPage();
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind.startsWith("webgl")) return null;
      return get.call(this, kind, ...args);
    };
  });
  await fallback.goto(p.url() + "?sample=A");
  await fallback.locator("svg[role=img]").waitFor({ timeout: 5000 });
  await fallback.close();
  assert.equal(errors.length, 0);
  console.log("Studio smoke passed");
} finally {
  await browser.close();
}
