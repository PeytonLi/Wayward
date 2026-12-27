// Records the live studio frame by frame on a paused clock, so motion is exactly 30 fps.
// Usage: node video/record.mjs [take ...]
import { chromium } from "@playwright/test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const site = process.env.WAYWARD_URL || "https://exciting-oriole-49.convex.site/";
const out = "video/assets";
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"] });
async function open(scale, path = "/", size = { width: 1600, height: 900 }) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: scale });
  await context.route(/\.ingest(?:\.[a-z]+)?\.sentry\.io\//, (r) => r.fulfill({ status: 200, body: "{}" }));
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(new URL(path, site).href);
  if (path === "/") {
    await page.locator("canvas").waitFor();
    await settle(page);
  }
  await page.waitForTimeout(500);
  return page;
}
const settle = (page) => page.getByRole("button", { name: "Replay", exact: true }).waitFor();
const button = (page, name) => page.getByRole("button", { name, exact: true });
const arrived = (page, n) => page.getByRole("heading", { name: `${n} of 3 arrived` }).waitFor();
const cinema = `.stage{position:fixed!important;inset:0;z-index:99;background:var(--page)}
  .stage h1,.look,.tag.lift{display:none!important}
  .scene{height:100vh!important;margin:0!important;border-radius:0!important}`;
async function take(name, setup, script, path) {
  const page = await open(1.6, path);
  // A second page, such as someone's phone, is filmed in step with the first.
  const beside = await setup(page);
  await page.evaluate(() => {
    const c = document.createElement("div");
    c.id = "cur";
    c.style.cssText = "position:fixed;left:0;top:0;z-index:9999;pointer-events:none;width:30px;height:30px;transform-origin:4px 3px";
    c.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2.5v17l4.6-4.3 2.9 6.6 3-1.3-2.9-6.5H18z" fill="#12231e" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.append(c);
  });
  const dir = `video/.frames/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  if (beside) {
    rmSync(dir + "-phone", { recursive: true, force: true });
    mkdirSync(dir + "-phone", { recursive: true });
    await beside.clock.pauseAt(await beside.evaluate(() => Date.now() + 50));
  }
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 50));
  let n = 0, x = 820, y = 780, press = 0;
  async function frame() {
    await page.mouse.move(x, y);
    await page.evaluate(([x, y, s]) => (document.getElementById("cur").style.transform = `translate(${x - 4}px,${y - 3}px) scale(${s})`), [x, y, press-- > 0 ? 0.8 : 1]);
    await page.clock.runFor(n % 3 ? 33 : 34);
    const file = String(n).padStart(4, "0") + ".jpg";
    if (beside) {
      await beside.clock.runFor(n % 3 ? 33 : 34);
      await beside.screenshot({ path: `${dir}-phone/${file}`, type: "jpeg", quality: 93 });
    }
    await page.screenshot({ path: `${dir}/${file}`, type: "jpeg", quality: 93 });
    n++;
  }
  const rec = {
    page,
    at: () => n / 30,
    hide: () => page.evaluate(() => (document.getElementById("cur").hidden = true)),
    async until(t) { while (n < t * 30) await frame(); },
    async to(target, t, fx = 0.55, fy = 0.6) {
      const b = await target.boundingBox(), x0 = x, y0 = y, from = n, frames = Math.round(t * 30) - n;
      for (let i = 1; i <= frames; i++) {
        const k = i / frames, e = k * k * (3 - 2 * k);
        x = x0 + (b.x + b.width * fx - x0) * e;
        y = y0 + (b.y + b.height * fy - y0) * e;
        await frame();
      }
    },
    async drag(target, t, fx) { press = 1e9; await page.mouse.down(); await rec.to(target, t, fx, 0.5); await page.mouse.up(); press = 0; },
    async type(text) { for (const c of text) { await page.keyboard.type(c); await frame(); } },
    async click() { press = 4; await page.mouse.down(); await page.mouse.up(); await frame(); },
    // Ends with the target this far from the top of the window.
    async scroll(target, t, gap) {
      const dy = (await target.boundingBox()).y - gap;
      const frames = Math.round(t * 30) - n, s0 = await page.evaluate(() => scrollY);
      for (let i = 1; i <= frames; i++) {
        const k = i / frames;
        await page.evaluate((s) => scrollTo(0, s), s0 + dy * k * k * (3 - 2 * k));
        await frame();
      }
    },
  };
  await script(rec);
  await page.context().close();
  for (const x of beside ? ["", "-phone"] : [""]) {
    const r = spawnSync("ffmpeg", ["-y", "-v", "error", "-framerate", "30", "-i", `${dir}${x}/%04d.jpg`, "-c:v", "libx264", "-crf", "14", "-g", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${out}/${name}${x}.mp4`]);
    console.log(name + x, n, "frames", String(r.stderr));
  }
}
const takes = {
  walk: () => take("walk", async (p) => { await p.addStyleTag({ content: cinema }); }, async (r) => {
    await r.hide();
    await r.page.evaluate(() => document.querySelector(".play").click());
    await r.until(5.4);
  }),
  fix: () => take("fix", async () => {}, async (r) => {
    await r.to(button(r.page, "Fix the directions"), 1.15);
    await r.click();
    await r.until(6);
  }),
  lift: () => take("lift", async (p) => { await button(p, "Fix the directions").click(); await arrived(p, 3); await settle(p); }, async (r) => {
    await r.to(r.page.getByRole("switch", { name: "East Lift" }), 1.3);
    await r.click();
    await r.until(4.2);
    await r.to(button(r.page, "Fix the directions"), 5.5);
    await r.click();
    await r.until(11.2);
  }),
  voice: () => take("voice", async () => {}, async (r) => {
    await r.to(button(r.page, "More"), 0.7);
    await r.click();
    await r.until(0.95);
    await r.to(button(r.page, "Use a recording"), 1.4);
    await r.click();
    await r.until(1.7);
    await r.to(button(r.page, "Try a sample recording"), 2.3);
    await r.click();
    await r.page.locator("button.word").last().waitFor();
    await r.until(4.2);
    await r.to(r.page.locator("button.word").last(), 5.4);
    await r.until(6.5);
    await r.click();
    await r.until(8.8);
  }),
  lost: () => {
    let phone;
    return take("lost", async (p) => {
      await button(p, "More").click();
      await button(p, "“I’m lost” codes").click();
      const url = new URL(await p.getByRole("link", { name: "Open the page for Junction" }).getAttribute("href"));
      await button(p, "Close").click();
      phone = await open(2, url.pathname + url.hash, { width: 390, height: 720 });
      return phone;
    }, async (r) => {
      await r.hide();
      const tap = async (name) => {
        const b = button(phone, name);
        await b.evaluate((el) => (el.style.background = "#ffd34d"));
        await r.until(r.at() + 0.2);
        await b.click();
      };
      await r.until(2.4);
      await tap("Oncology");
      await r.until(4.1);
      await tap("I can’t see that name on a sign");
      await r.until(8.4);
    });
  },
  why: () => take("why", async () => {}, async (r) => {
    const section = (name) => r.page.locator("section", { has: r.page.getByRole("heading", { name }) });
    const slider = (i) => r.page.getByRole("slider").nth(i);
    await r.until(8);
    await r.scroll(section("Everyone who checks"), 8.9, 30);
    await r.until(9.6);
    await r.scroll(section("Getting lost is expensive"), 10.5, 40);
    await r.until(13.2);
    await r.to(slider(0), 13.9, 0.187, 0.5);
    await r.drag(slider(0), 15, 0.52);
    await r.to(slider(1), 15.4, 0.15, 0.5);
    await r.drag(slider(1), 16.2, 0.29);
    await r.until(17);
    await r.scroll(section("Where it fits"), 17.8, 60);
    await r.until(20);
  }, "/why"),
  depts: () => take("depts", async () => {}, async (r) => {
    const plate = r.page.getByRole("button", { name: /^Department/ });
    await r.to(plate, 0.8);
    await r.click();
    await r.until(2.9);
    await r.to(r.page.getByRole("button", { name: /^Fix all/ }), 3.7);
    await r.click();
    await r.until(4.2);
    await r.to(plate, 4.6);
    await r.click();
    await r.until(6.6);
  }),
  words: () => take("words", async (p) => { await button(p, "Fix the directions").click(); await arrived(p, 3); await settle(p); }, async (r) => {
    await r.to(r.page.getByRole("button", { name: /^Name on the sign/ }), 0.7);
    await r.click();
    await r.until(1);
    await r.to(r.page.getByRole("option", { name: "Oncology" }), 1.5);
    await r.click();
    await r.to(button(r.page, "Margaret’s view"), 3);
    await r.click();
    await r.until(6.8);
  }),
  batch: () => take("batch", async (p) => {
    await button(p, "More").click();
    await button(p, "Test many letters").click();
    const box = p.getByRole("textbox", { name: "Letters", exact: true });
    p.letters = await box.inputValue();
    await box.fill("");
    await p.waitForTimeout(400);
  }, async (r) => {
    const box = r.page.getByRole("textbox", { name: "Letters", exact: true });
    await r.to(box, 0.6);
    await r.click();
    await r.until(0.9);
    await box.fill(r.page.letters);
    await r.until(3.6);
    await r.to(button(r.page, "Fix 5 letters"), 4.6);
    await r.click();
    await r.until(7.4);
  }),
  codes: () => take("codes", async () => {}, async (r) => {
    await r.to(button(r.page, "More"), 0.5);
    await r.click();
    await r.until(0.7);
    await r.to(button(r.page, "“I’m lost” codes"), 1.05);
    await r.click();
    await r.until(2.8);
  }),
  own: () => take("own", async (p) => {
    await p.evaluate(() => localStorage.setItem("wayward.plan", JSON.stringify({ floors: [{ ratio: 0.5 }], points: [], links: [], closed: [] })));
    await p.reload();
    await p.locator(".results").getByRole("button", { name: "Edit the building" }).click();
  }, async (r) => {
    const { page } = r, level = page.getByRole("group", { name: "Level 1" });
    const tap = async (tool, t, x, y) => {
      if (tool) { await r.to(button(page, tool), t - 0.45); await r.click(); }
      await r.to(level, t, x, y);
      await r.click();
    };
    await r.to(page.locator("label.button"), 0.8);
    await r.click();
    await page.locator("input[type=file]").setInputFiles(`${out}/floorplan.png`);
    await level.locator("image").waitFor();
    await r.until(1.4);
    await tap("", 2, 0.07, 0.5);
    await tap("Turn", 3, 0.565, 0.5);
    const name = async (label, text) => {
      await page.getByLabel(label).focus();
      await page.getByLabel(label).selectText();
      await r.type(text);
    };
    await name("Name", "the shop");
    await tap("Department", 4.2, 0.565, 0.2);
    for (const [label, text] of [["Name in the letter", "Eye clinic"], ["Name on the sign", "Ophthalmology"]]) await name(label, text);
    await r.to(button(page, "Done"), 6);
    await r.click();
    await r.until(7);
    await r.to(button(page, "Fix the directions"), 7.6);
    await r.click();
    await r.until(9.8);
  }, "/plan"),
  // Needs two test accounts in one WorkOS organization: TEAM="admin@… password member@… password"
  team: () => {
    const [ae, ap, me, mp] = (process.env.TEAM || "").split(" ");
    const signIn = async (p, email, password) => {
      await button(p, "More").click();
      await button(p, "Team review").click();
      await button(p, "Sign in with WorkOS").click();
      await p.locator("input[type=email],input[name=email]").first().fill(email);
      await p.keyboard.press("Enter");
      await p.locator("input[type=password]").first().fill(password);
      await p.keyboard.press("Enter");
      await p.waitForURL((u) => u.href.startsWith(site));
      await button(p, "Sign out").waitFor();
      await p.getByText("No decisions yet.").waitFor();
    };
    return take("team", async (p) => {
      await button(p, "Fix the directions").click();
      await arrived(p, 3);
      const phone = await open(2, "/", { width: 390, height: 720 });
      await Promise.all([signIn(p, ae, ap), signIn(phone, me, mp)]);
      await p.waitForTimeout(6000);
      for (const x of [p, phone]) await x.evaluate(() => document.activeElement.blur());
      return phone;
    }, async (r) => {
      await r.until(1.6);
      await r.to(button(r.page, "Approve"), 2.7);
      await r.click();
      await r.until(6.8);
    });
  },
  stills: async () => {
    const p = await open(3);
    await p.screenshot({ path: `${out}/still.png` });
    // Where things are, so build.py can point at them.
    const box = async (l) => { const b = await l.boundingBox(); return [b.x, b.y, b.width, b.height].map(Math.round); };
    const people = p.locator(".cases button");
    writeFileSync("video/boxes.json", JSON.stringify({
      card: await box(p.locator(".results")), told: await box(p.locator(".told")), wrong: await box(p.locator(".told .wrong")),
      people: [await box(people.nth(0)), await box(people.nth(1)), await box(people.nth(2))],
      scene: await box(p.locator(".scene")), east: await box(p.getByRole("switch", { name: "East Lift" })), fix: await box(button(p, "Fix the directions")),
    }));
    await button(p, "Margaret’s view").click();
    await p.addStyleTag({ content: cinema });
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/eye.png` });
    await p.context().close();
    console.log("stills");
  },
  sheets: async () => {
    const p = await open(1.5);
    await button(p, "Fix the directions").click();
    await arrived(p, 3);
    for (const [id, label] of [["en", "English"], ["es", "Español"], ["fr", "Français"], ["zh", "中文"]]) {
      await p.emulateMedia({ media: "screen" });
      await p.setViewportSize({ width: 1600, height: 900 });
      await p.getByRole("button", { name: /^Language/ }).click();
      await p.getByRole("option", { name: label }).click();
      await p.emulateMedia({ media: "print" });
      await p.setViewportSize({ width: 760, height: 1000 });
      await p.addStyleTag({ content: "@media print{body{background:#fff}.sheet{padding:44px}}" });
      await p.waitForTimeout(200);
      await p.screenshot({ path: `${out}/sheet-${id}.png` });
    }
    await p.context().close();
    console.log("sheets");
  },
};
const wanted = process.argv.slice(2);
await Promise.all((wanted.length ? wanted : Object.keys(takes)).map((k) => takes[k]().catch((e) => console.log(k, "FAILED", e.message))));
await browser.close();
