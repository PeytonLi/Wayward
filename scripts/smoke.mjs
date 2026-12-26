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
  await press(p, "Hear Margaret");
  await p.waitForFunction(
    () => document.querySelector("video.clip")?.currentTime > 0.2,
  );
  await press(p, "Stop");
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
async function letters() {
  const p = await open(await visit({ reducedMotion: "reduce" }));
  await more(p, "Test many letters");
  await p.getByText("0 of 5 work for everyone").waitFor();
  await press(p, "Fix 5 letters");
  await p.getByText("5 of 5 work for everyone").waitFor();
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "letters.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      'Department,Directions\nRheumatology,Go east\nCardiology,"At reception go west. Take West Lift to level 2. Follow signs for Cardiology."',
    ),
  });
  await p.getByText("1 of 2 work for everyone").waitFor();
  await p.getByText("no department with this name").waitFor();
  const saved = p.waitForEvent("download");
  await press(p, "Save");
  assert.equal((await saved).suggestedFilename(), "directions.csv");
  await press(p, "See why");
  await score(p, 3);
  // The handout changes language. The names on the signs don't.
  await p.getByRole("button", { name: /^Language/ }).click();
  await p.getByRole("option", { name: "Español" }).click();
  await p.getByText("Ask a translator").waitFor();
  assert.match(
    await p.locator(".sheet").textContent(),
    /Siga los letreros que dicen Cardiology/,
  );
}
async function codes() {
  const p = await open(await visit({ reducedMotion: "reduce" }));
  await more(p, "“I’m lost” codes");
  const url = await p
    .getByRole("link", { name: "Open the page for Junction" })
    .getAttribute("href");
  // The code must not carry the key that can read this workspace.
  const key = await p.evaluate(() => localStorage.getItem("wayward.guest.1"));
  assert.ok(key && !url.includes(key));
  assert.equal(await p.locator(".posters article").count(), 5);
  await press(p, "Close");
  const scan = await open(
    await visit({ viewport: { width: 360, height: 740 } }),
    new URL(url).pathname + new URL(url).hash,
  );
  await press(scan, "Oncology");
  await press(scan, "I can’t see that name on a sign");
  await scan.getByRole("heading", { name: "Thank you" }).waitFor();
  // The pin arrives on the model without a reload.
  await p.getByText("1 lost here").waitFor();
  const bad = await open(await visit({}), "/lost#J2-nope");
  await bad.getByText("This code isn’t working").waitFor();
}
async function why() {
  const context = await visit({ viewport: { width: 320, height: 700 } });
  const p = await open(context);
  await p.getByRole("link", { name: "Why it matters" }).click();
  await p.getByText("$32,850").waitFor();
  await p.getByRole("slider").first().fill("120");
  await p.getByText("$65,700").waitFor();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await p.getByRole("link", { name: "Watch three people try" }).first().click();
  await p.getByRole("heading", { name: "Can they find" }).waitFor();
}
async function building() {
  const context = await visit({ reducedMotion: "reduce" });
  let p = await open(context, "/plan");
  await score(p, 1);
  await press(p, "Fix the directions");
  await score(p, 3);
  await p.getByRole("switch", { name: "Garden Lift" }).click();
  await p.getByText("no step-free way there").waitFor();
  // A new building: upload a plan, then tap an entrance, a turn and a department.
  await press(p, "Edit the building");
  const buffer = await p.screenshot({
    clip: { x: 0, y: 0, width: 400, height: 200 },
  });
  await p
    .locator("input[type=file]")
    .last()
    .setInputFiles({ name: "plan.png", mimeType: "image/png", buffer });
  const level = p.getByRole("group", { name: "Level 1" });
  await level.locator("image").waitFor();
  const tap = async (x, y) => {
    const { width, height } = await level.boundingBox();
    await level.click({ position: { x: width * x, y: height * y } });
  };
  await tap(0.1, 0.5);
  await press(p, "Turn");
  await tap(0.5, 0.5);
  await press(p, "Department");
  await tap(0.8, 0.3);
  await p.getByLabel("Name in the letter").fill("X-ray");
  await p.getByLabel("Name on the sign").fill("Radiography");
  await press(p, "Done");
  await score(p, 1);
  await p.close();
  p = await open(context, "/plan");
  await p.getByRole("button", { name: "Department: X-ray" }).waitFor();
  await press(p, "Fix the directions");
  await score(p, 3);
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
    letters(),
    codes(),
    building(),
    why(),
    phone(),
    phoneWithout3d(),
  ]);
  assert.deepEqual(errors, []);
  console.log("Studio smoke passed");
} finally {
  await browser.close();
}
