// Drives the studio in headless Chrome. WAYWARD_URL selects a hosted copy.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { examples, places, script, toLink } from "../src/domain.ts";
import sample from "../src/sample.json" with { type: "json" };
const site = process.env.WAYWARD_URL || "http://127.0.0.1:5173/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
async function visit(options) {
  const context = await browser.newContext(options);
  // Deliberately disabling WebGL below must not send a real incident.
  await context.route(/\.ingest(?:\.[a-z]+)?\.sentry\.io\//, (route) =>
    route.fulfill({ status: 200, body: "{}" }),
  );
  return context;
}
async function open(context, path = "/") {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e));
  await page.goto(new URL(path, site).href);
  return page;
}
const score = (page, n) =>
  page.getByRole("heading", { name: `${n} of 3 arrived` }).waitFor();
const press = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
const more = async (page, name) => {
  await press(page, "More");
  await press(page, name);
};
async function journey() {
  const context = await visit({ reducedMotion: "reduce" });
  const p = await open(context);
  await p.locator("canvas").waitFor();
  await score(p, 1);
  assert.equal(await p.locator(".tag.person:not([hidden])").count(), 3);
  assert.match(await p.locator(".told .wrong").innerText(), /Follow signs for/);
  await press(p, "Margaret’s view");
  await p.getByText("The junction sign points to Cancer Centre").waitFor();
  await press(p, "Whole building");
  // A second tab follows along through Convex.
  const second = await open(context);
  await p.bringToFront();
  await press(p, "Fix the directions");
  await score(p, 3);
  await score(second, 3);
  await p.getByRole("switch", { name: "East Lift" }).click();
  await score(p, 0);
  await press(p, "Fix the directions");
  await score(p, 3);
  await p.getByRole("switch", { name: "West Lift" }).click();
  await p.getByText("No wording can fix this").waitFor();
  await press(p, "Undo");
  await score(p, 3);
  // Guests never see each other's tests.
  await score(await open(await visit({ reducedMotion: "reduce" })), 1);
  await more(p, "Start over");
  await score(p, 1);
  await score(second, 1);
  // The department board, by keyboard.
  const plate = p.getByRole("button", { name: /^Department/ });
  await plate.press("Enter");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await score(p, 2);
  await p.getByRole("button", { name: "Hear Daniel" }).waitFor();
  await p.getByRole("switch", { name: "West Lift" }).click();
  await plate.click();
  await press(p, "Fix all 5");
  await score(p, 3);
  assert.equal(await p.locator(".sheet li").count(), 4);
  await plate.click();
  assert.equal(await p.getByLabel("3 of 3 arrive").count(), 5);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(".menu").count(), 0);
  // Editing one word tests at once.
  await p.getByRole("button", { name: /^Way up/ }).click();
  await p.getByRole("option", { name: "the stairs" }).click();
  await score(p, 2);
  await more(p, "Team review");
  await p.getByRole("button", { name: "Sign in with WorkOS" }).waitFor();
  await press(p, "Close");
}
async function recording() {
  const p = await open(await visit({ reducedMotion: "reduce" }));
  await more(p, "Use a recording");
  await press(p, "Try a sample recording");
  await p.locator("button.word").last().click();
  await p.waitForFunction(
    (start) => document.querySelector(".speech audio")?.currentTime > start,
    sample.words.at(-1).start / 1000,
  );
  const text = p.getByLabel("Directions transcript");
  await text.fill("Turn at the desk");
  await p.getByText(/Can’t test “Turn at the desk”/).waitFor();
  await text.fill(script(examples().B).join(" "));
  await press(p, "Use these directions");
  await score(p, 3);
  // Every recorded line exists on the host.
  const clips = new Set(
    Object.keys(places).flatMap((to) =>
      Object.values(examples(to)).flatMap(script),
    ),
  );
  await Promise.all(
    [...clips].map(async (line) => {
      const clip = line.toLowerCase().replace(".", "").replaceAll(" ", "-");
      const res = await p.request.get(new URL(`/voice/${clip}.mp3`, site).href);
      assert.equal(res.headers()["content-type"], "audio/mpeg", clip);
    }),
  );
}
async function links() {
  const context = await visit({ reducedMotion: "reduce" });
  for (const path of ["/?sample=C", "/#" + toLink(examples("imaging").C)]) {
    const p = await open(context, path);
    await score(p, 0);
    assert.equal(await p.locator(".picker").count(), 0);
    assert.equal(await p.getByRole("switch").first().isDisabled(), true);
    assert.equal(
      await p.getByRole("button", { name: "Fix the directions" }).count(),
      0,
    );
  }
}
// Labels sit on the model, so nothing may cover a lift switch on a small screen.
async function phone() {
  const p = await open(
    await visit({
      viewport: { width: 320, height: 700 },
      reducedMotion: "reduce",
    }),
  );
  await p.locator("canvas").waitFor();
  await score(p, 1);
  const boxes = await p
    .locator(".tag.lift, .tag.target")
    .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON()));
  boxes.forEach((a, i) =>
    boxes
      .slice(i + 1)
      .forEach((b) =>
        assert.ok(
          a.right <= b.left ||
            b.right <= a.left ||
            a.bottom <= b.top ||
            b.bottom <= a.top,
          "labels overlap on a phone",
        ),
      ),
  );
}
async function phoneWithout3d() {
  const context = await visit({ viewport: { width: 320, height: 700 } });
  await context.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const p = await open(context);
  await p.getByRole("img", { name: /route diagram/ }).waitFor();
  await p.getByRole("switch", { name: "East Lift" }).click();
  await press(p, "Fix the directions");
  await score(p, 3);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
}
try {
  await Promise.all([
    journey(),
    recording(),
    links(),
    phone(),
    phoneWithout3d(),
  ]);
  assert.deepEqual(errors, []);
  console.log("Studio smoke passed");
} finally {
  await browser.close();
}
