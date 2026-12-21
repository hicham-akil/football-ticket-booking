// Run after npm run build. Exercise the production CSS without changing an application route.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

async function checkFoundation() {
  const dist = path.resolve(__dirname, "../dist");
  const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
  const styles = [...html.matchAll(/href="([^"]+\.css)"/g)];
  assert.ok(styles.length, "Build the frontend before checking its stylesheet");
  const executablePath =
    process.env.CHROMIUM_PATH ||
    [
      process.env.PROGRAMFILES + "/Google/Chrome/Application/chrome.exe",
      process.env["PROGRAMFILES(X86)"] + "/Microsoft/Edge/Application/msedge.exe",
    ].find(fs.existsSync);
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ reducedMotion: "no-preference" });
    await page.setContent(`<!doctype html><html lang="en"><body>
      <div class="fp-canvas"><main class="fp-shell">
        <h1>Upcoming matches</h1>
        <select aria-label="Team"><option>All</option></select>
        <textarea aria-label="Notes"></textarea>
        <div class="fp-inverse"><button>Check order</button></div>
        <button aria-pressed="false">Select seat</button>
      </main></div>
    </body></html>`);
    for (const [, href] of styles)
      await page.addStyleTag({ path: path.join(dist, href) });

    const style = (selector, property) =>
      page
        .locator(selector)
        .evaluate(
          (element, key) => getComputedStyle(element).getPropertyValue(key),
          property,
        );
    assert.equal(await style(".fp-canvas", "color-scheme"), "light");
    assert.match(await style(".fp-canvas", "background-image"), /linear-gradient/);
    assert.equal(await style("h1", "font-size"), "32px");
    assert.equal(await style("select", "border-radius"), "8px");
    assert.notEqual(await style(".fp-inverse button", "transition-duration"), "0s");
    assert.equal(await style("[aria-pressed]", "transition-duration"), "0s");

    for (const width of [320, 390, 768, 800, 801, 1024, 1050, 1051, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const shell = await page.locator("main").boundingBox();
      assert.equal(shell.width, Math.min(width, 1200));
      assert.equal(shell.x, Math.max(0, (width - 1200) / 2));
      assert.equal(await style("main", "padding-left"), width <= 800 ? "14px" : "24px");
      assert.equal(await style("main", "padding-top"), width <= 800 ? "20px" : "32px");
      assert.equal(
        await style("main", "--fp-zone-width"),
        width <= 800 ? "100%" : width <= 1050 ? "15rem" : "14.375rem",
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    }
    for (const selector of ["select", "textarea", ".fp-inverse button"]) {
      await page.keyboard.press("Tab");
      assert.ok(
        await page.locator(selector).evaluate((el) => el.matches(":focus-visible")),
      );
      assert.equal(await style(selector, "outline-style"), "solid");
      assert.equal(await style(selector, "outline-width"), "2px");
      assert.equal(await style(selector, "outline-offset"), "2px");
      assert.equal(
        await style(selector, "outline-color"),
        selector === ".fp-inverse button" ? "rgb(255, 255, 255)" : "rgb(17, 18, 20)",
      );
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await style(".fp-inverse button", "transition-duration"), "0s");
    assert.equal(await style("html", "scroll-behavior"), "auto");
    console.log(
      "PASS: production foundation, nine widths, keyboard focus and reduced motion.",
    );
  } finally {
    await browser.close();
  }
}

checkFoundation().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
