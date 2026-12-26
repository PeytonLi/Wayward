import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { examples, places, script, toLink } from "../src/domain.ts";
import sample from "../src/sample.json" with { type: "json" };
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
  await click("Hear Margaret");
  await p.waitForFunction(
    () => document.querySelector(".visitor audio").currentTime > 0.1,
  );
  await p.locator(".visitor audio").evaluate((a) => a.pause());
  await click("Hear Margaret");
  await p.locator(".visitor audio").evaluate((a) => a.pause());
  await click("Replay");
  await p.getByRole("button", { name: "Replay", exact: true }).waitFor();
  await click("Eye level");
  await p.getByRole("img", { name: /sign points to Cancer Centre/ }).waitFor();
  if (process.env.WAYWARD_SHOTS) {
    await p.locator(".stage").scrollIntoViewIfNeeded();
    await p.locator(".stage").screenshot({ path: "eye.png" });
  }
  await click("Map");
  await p.locator("svg[role=img]").waitFor();
  const second = await context.newPage();
  await second.goto(p.url());
  await p.bringToFront();
  await p
    .getByText(/Clearer directions/)
    .first()
    .click();
  await p.getByText("3 of 3 arrived", { exact: true }).waitFor();
  await second
    .getByText("3 of 3 arrived", { exact: true })
    .waitFor({ timeout: 7000 });
  await click("Show before");
  await p.locator("mark").waitFor();
  await p
    .getByText(/East Lift breaks/)
    .first()
    .click();
  await p.getByText("0 of 3 arrived", { exact: true }).waitFor();
  const guest = await browser.newPage();
  await guest.goto(p.url());
  await guest.getByText("1 of 3 arrived", { exact: true }).waitFor();
  await guest.goto(p.url() + "?sample=C");
  await guest.getByText("0 of 3 arrived", { exact: true }).waitFor();
  assert.equal(
    await guest.getByText("Test directions", { exact: true }).count(),
    0,
  );
  assert.equal(await guest.locator("aside select, aside input").count(), 0);
  await guest.getByRole("button", { name: "Hear line 1" }).click();
  await guest.close();
  if (!process.env.WAYWARD_URL) {
    const response = await p.request.post(p.url() + "speech", {
      data: "invalid",
    });
    assert([503, 403].includes(response.status()));
  }
  await p.reload();
  await p.getByText("0 of 3 arrived", { exact: true }).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator("canvas").waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Reset demo");
  await p.getByText("1 of 3 arrived", { exact: true }).waitFor();
  if (process.env.WAYWARD_SHOTS) await p.screenshot({ path: "phone.png" });
  await second
    .getByText("1 of 3 arrived", { exact: true })
    .waitFor({ timeout: 4000 });
  await p.getByText("Type or use a recording").click();
  await click("Try a sample recording");
  await p.locator(".word").last().click();
  await p.waitForFunction(
    (start) =>
      document.querySelector("#directions details audio")?.currentTime > start,
    sample.words.at(-1).start / 1000,
  );
  await p.locator("#directions details audio").evaluate((a) => a.pause());
  await p.getByText("Use these directions").waitFor();
  await p.getByLabel("Directions transcript").fill("Turn at the desk");
  await p.getByText(/Can’t test “Turn at the desk”/).waitFor();
  await click("Reset text");
  await click("Use these directions");
  await p
    .getByText(/Both lifts break/)
    .first()
    .click();
  await p.getByText(/Better wording can’t fix this/).waitFor();
  await click("Reset demo");
  await click("Apply fix and retest");
  await p.getByText("3 of 3 arrived", { exact: true }).waitFor();
  await p.getByText(/1 → 3 arrivals/).waitFor();
  await click("Reset demo");
  // Another destination, then every destination at once.
  const board = p.getByRole("region", { name: "Every destination" });
  await p.getByLabel("Destination", { exact: true }).selectOption("cardiology");
  await p.getByText("2 of 3 arrived", { exact: true }).waitFor();
  await p.getByRole("button", { name: "Hear Daniel" }).waitFor();
  await p.getByRole("switch").last().click();
  await click("Test directions");
  await click("Fix all 5");
  await p.getByText("3 of 3 arrived", { exact: true }).waitFor();
  assert.equal(await board.getByText("3 of 3 arrive").count(), 5);
  await p.getByRole("button", { name: "Print for patients" }).waitFor();
  assert.equal(await p.locator(".sheet li").count(), 4);
  // Every recorded line exists on the host.
  for (const to of Object.keys(places))
    for (const r of Object.values(examples(to)))
      for (const line of script(r)) {
        const clip = line.toLowerCase().replace(".", "").replaceAll(" ", "-");
        const res = await p.request.get(
          new URL(`/voice/${clip}.mp3`, site).href,
        );
        assert.equal(res.headers()["content-type"], "audio/mpeg", clip);
      }
  // A private link reproduces the test, read-only.
  const link = await context.newPage();
  await link.goto(new URL("/#" + toLink(examples("imaging").C), site).href);
  await link.getByText("0 of 3 arrived", { exact: true }).waitFor();
  assert.equal(await link.locator("aside select, aside input").count(), 0);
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
