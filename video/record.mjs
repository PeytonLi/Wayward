// Records the live studio frame by frame on a paused clock, so motion is exactly 30 fps.
// Usage: node video/record.mjs [take ...]
import { chromium } from "@playwright/test";
import { mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
const site = process.env.WAYWARD_URL || "https://exciting-oriole-49.convex.site/";
const out = "video/assets";
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"] });
async function open(scale) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: scale });
  await context.route(/sentry\.io\//, (r) => r.fulfill({ status: 200, body: "{}" }));
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(site);
  await page.locator("canvas").waitFor();
  await settle(page);
  return page;
}
const settle = (page) => page.getByRole("button", { name: "Replay", exact: true }).waitFor();
const button = (page, name) => page.getByRole("button", { name, exact: true });
const cinema = `.stage{position:fixed!important;inset:0;z-index:99;border-radius:0!important}
  .scene{height:100vh!important}.views,.floor,.sign{display:none!important}`;
async function take(name, setup, script) {
  const page = await open(1.6);
  await setup(page);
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
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 50));
  let n = 0, x = 820, y = 780, press = 0;
  async function frame() {
    await page.mouse.move(x, y);
    await page.evaluate(([x, y, s]) => (document.getElementById("cur").style.transform = `translate(${x - 4}px,${y - 3}px) scale(${s})`), [x, y, press-- > 0 ? 0.8 : 1]);
    await page.clock.runFor(n % 3 ? 33 : 34);
    await page.screenshot({ path: `${dir}/${String(n++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 93 });
  }
  const rec = {
    page,
    hide: () => page.evaluate(() => (document.getElementById("cur").hidden = true)),
    async until(t) { while (n < t * 30) await frame(); },
    async to(target, t) {
      const b = await target.boundingBox(), x0 = x, y0 = y, from = n, frames = Math.round(t * 30) - n;
      for (let i = 1; i <= frames; i++) {
        const k = i / frames, e = k * k * (3 - 2 * k);
        x = x0 + (b.x + b.width * 0.55 - x0) * e;
        y = y0 + (b.y + b.height * 0.6 - y0) * e;
        await frame();
      }
    },
    async click() { press = 4; await page.mouse.down(); await page.mouse.up(); await frame(); },
    async scroll(dy, t) {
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
  const r = spawnSync("ffmpeg", ["-y", "-v", "error", "-framerate", "30", "-i", `${dir}/%04d.jpg`, "-c:v", "libx264", "-crf", "14", "-g", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${out}/${name}.mp4`]);
  console.log(name, n, "frames", String(r.stderr));
}
const takes = {
  walk: () => take("walk", async (p) => { await p.addStyleTag({ content: cinema }); }, async (r) => {
    await r.hide();
    await r.page.evaluate(() => document.querySelector(".play").click());
    await r.until(6);
  }),
  fix: () => take("fix", async () => {}, async (r) => {
    await r.to(button(r.page, "Apply fix and retest"), 0.95);
    await r.click();
    await r.until(6.8);
  }),
  lift: () => take("lift", async (p) => { await button(p, "Clearer directions").click(); await settle(p); }, async (r) => {
    await r.to(r.page.getByRole("switch").first(), 1.1);
    await r.click();
    await r.until(1.5);
    await r.to(button(r.page, "Test directions"), 2.4);
    await r.click();
    await r.until(5.9);
    await r.to(button(r.page, "Reroute west"), 6.8);
    await r.click();
    await r.until(12);
  }),
  voice: () => take("voice", async () => {}, async (r) => {
    await r.to(r.page.getByText("Type or use a recording"), 0.8);
    await r.click();
    await r.until(1.1);
    await r.to(button(r.page, "Try a sample recording"), 1.7);
    await r.click();
    await r.page.locator(".word").last().waitFor();
    await r.until(2.2);
    await r.scroll(300, 3.2);
    await r.to(r.page.locator(".word").last(), 4.6);
    await r.until(6.5);
    await r.click();
    await r.until(8.6);
  }),
  stills: async () => {
    const p = await open(3);
    await p.screenshot({ path: `${out}/still.png` });
    await button(p, "Eye level").click();
    await p.addStyleTag({ content: cinema });
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/eye.png` });
    await p.context().close();
    console.log("stills");
  },
};
const wanted = process.argv.slice(2);
await Promise.all((wanted.length ? wanted : Object.keys(takes)).map((k) => takes[k]()));
await browser.close();
