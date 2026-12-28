// Hold real asset requests so even a fast local build exercises all startup states.
import { text } from "../src/copy.ts";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { resolve, sep } from "node:path";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const site = "https://game.test/Aatmanirbhar/";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    locale: "bn-IN",
    hasTouch: true,
    isMobile: true,
  });
  page.setDefaultTimeout(120_000);
  let failure = "module";
  const script = Promise.withResolvers();
  const lighting = Promise.withResolvers();
  const downloads = new Map();
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    assert(url.startsWith(site));
    const asset = url.slice(site.length) || "index.html";
    const file = resolve(root, asset);
    assert(file.startsWith(resolve(root) + sep));
    if (asset.endsWith(".js")) {
      if (failure === "module") return route.abort();
      if (!failure) await script.promise;
    }
    if (asset.endsWith(".hdr") && failure === "texture") return route.abort();
    if (!failure && /\.(jpg|hdr)$/.test(asset)) {
      downloads.set(asset, (downloads.get(asset) ?? 0) + 1);
      if (asset.endsWith(".hdr")) await lighting.promise;
    }
    await route.fulfill({ path: file });
  });
  // The logo is already in the HTML, with recovery if the script is missing.
  await page.goto(site);
  await page.locator("#boot a").waitFor({ state: "visible", timeout: 6000 });
  assert.equal(await page.locator("#boot a").textContent(), text.bn.reload);
  failure = "texture";
  await page.click("#boot a");
  await page.waitForSelector('#start[data-do="reload"]');
  await page.waitForSelector('[role="alert"]');
  assert.equal(await page.locator('[role="alert"]').textContent(), text.bn.loadError);
  console.log("Recovery available for both a missing module and a failed texture");
  failure = "";
  const loading = page.waitForEvent("domcontentloaded");
  await page.click("#start", { noWaitAfter: true });
  await page.waitForSelector("#boot svg");
  assert(await page.locator("#stage").evaluate((el) => el.inert));
  assert(!(await page.locator("#start").isVisible()));
  script.resolve();
  await loading;
  await page.waitForSelector('.track[aria-valuenow="4"]');
  assert.equal(downloads.size, 4);
  assert(!(await page.locator("#start").isVisible()));
  if (process.env.CAPTURE_LOAD) {
    await page.screenshot({ path: process.env.CAPTURE_LOAD, type: "png" });
  }
  lighting.resolve();
  await page.waitForSelector("#start:enabled");
  await page.waitForSelector("#boot", { state: "detached" });
  assert(!(await page.locator("#stage").evaluate((el) => el.inert)));
  assert.deepEqual([...downloads.values()], [1, 1, 1, 1]);
  console.log("Progress tracked four distinct map requests, then revealed the playable scene");
} finally {
  await browser.close();
}
