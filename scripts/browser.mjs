import { chromium, firefox, webkit } from "playwright-core";

// Firefox may need a display for WebGL on Linux. Chromium's software GL
// path is also used by the multi-touch test, which sends real CDP events.
export function launchBrowser() {
  const headless = !process.argv.includes("--headed");
  if (process.argv.includes("--firefox")) {
    return firefox.launch({
      headless,
      firefoxUserPrefs: { "webgl.force-enabled": true },
    });
  }
  if (process.argv.includes("--webkit")) return webkit.launch({ headless });
  return chromium.launch({
    headless,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: [
      "--enable-webgl",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
}
