const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

async function check() {
  const output = process.env.DESIGN_SCREENSHOTS;
  if (output) fs.mkdirSync(output, { recursive: true });
  const dist = path.resolve("dist/assets");
  for (const file of fs.readdirSync(dist).filter((file) => file.endsWith(".js"))) {
    assert.doesNotMatch(
      fs.readFileSync(path.join(dist, file), "utf8"),
      /\/ui-kit|Atlas Athletic|preview-only|Demo mode is read-only|Development preview/,
    );
  }
  const { createServer } = await import("vite");
  const server = await createServer({
    server: { host: "127.0.0.1", port: 0, strictPort: false, hmr: false },
  });
  const executablePath =
    process.env.CHROMIUM_PATH ||
    [
      process.env.PROGRAMFILES + "/Google/Chrome/Application/chrome.exe",
      process.env["PROGRAMFILES(X86)"] + "/Microsoft/Edge/Application/msedge.exe",
    ].find(fs.existsSync);
  const browser = await chromium.launch({ executablePath });
  try {
    await server.listen();
    const url = "http://127.0.0.1:" + server.httpServer.address().port;
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => {
      const target = new URL(route.request().url());
      if (target.origin !== url || target.pathname.startsWith("/api/")) {
        errors.push(target.pathname);
        return route.abort();
      }
      return route.continue();
    });
    for (const width of [1440, 768, 375]) {
      await page.setViewportSize({ width, height: 900 });
      async function capture(name) {
        await page.evaluate(() => document.fonts.ready);
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          width,
          name,
        );
        if (output)
          await page.screenshot({
            path: path.join(output, name + "-" + width + ".png"),
            fullPage: true,
            animations: "disabled",
          });
      }
      await page.goto(url + "/ui-kit");
      const primary = page.getByRole("button", { name: "Primary", exact: true });
      await primary.waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert(
        await page.evaluate(() =>
          Array.from(document.fonts).some(
            (f) => f.family === "Geist" && f.status === "loaded",
          ),
        ),
      );
      for (const el of [
        primary,
        page.locator("#team"),
        page.getByRole("combobox", { name: "Competition" }),
      ]) {
        assert.equal((await el.boundingBox()).height, width <= 800 ? 44 : 38);
      }
      assert.equal(
        await page.locator("form").evaluate((el) => new FormData(el).get("competition")),
        "",
      );
      const combo = page.getByRole("combobox", { name: "Competition" });
      const metrics = (el) => {
        const style = getComputedStyle(el);
        return [
          style.borderColor,
          style.borderRadius,
          style.backgroundColor,
          style.fontSize,
          style.paddingLeft,
        ];
      };
      assert.deepEqual(
        await page.locator("#team").evaluate(metrics),
        await combo.evaluate(metrics),
      );
      const competition = () =>
        page.locator("form").evaluate((el) => new FormData(el).get("competition"));
      await combo.press("Enter");
      await page.getByRole("option", { name: "All", selected: true }).waitFor();
      await combo.press("End");
      await combo.press("Enter");
      assert.equal(await competition(), "cup");
      await combo.press("Home");
      await combo.press("Escape");
      assert.equal(await competition(), "cup");
      await combo.press("Enter");
      await page
        .getByRole("option", { name: "Atlas Cup", selected: true })
        .locator("svg")
        .waitFor();
      await capture("open-select");
      await combo.press("Home");
      await combo.press("Enter");
      assert.equal(await competition(), "");
      await page.getByRole("button", { name: "Validate" }).click();
      const email = page.locator('input[name="email"]');
      const alert = page
        .getByRole("alert")
        .filter({ hasText: "Enter a valid email address." });
      await alert.waitFor();
      assert.equal(await email.getAttribute("aria-invalid"), "true");
      assert.equal(
        await email.getAttribute("aria-describedby"),
        await alert.getAttribute("id"),
      );
      assert(
        await email.evaluate(
          (el) =>
            document.activeElement === el &&
            getComputedStyle(el.parentElement).transform === "none",
        ),
      );
      await capture("field-error");
      await email.fill("amal@example.org");
      await alert.waitFor({ state: "detached" });
      assert.equal(await email.getAttribute("aria-invalid"), null);
      const original = (await primary.boundingBox()).width;
      await primary.click();
      assert(await primary.isDisabled());
      assert.equal((await primary.boundingBox()).width, original);
      await page.getByText("Toggle loading").click();
      for (const state of ["Ready", "Empty", "Error", "Loading"]) {
        await page.getByRole("tab", { name: state }).click();
        await page.locator('[role="tabpanel"][data-state="active"]').waitFor();
        if (state === "Loading") {
          await page.getByText("Loading matches…").waitFor();
          assert.equal(
            await page
              .locator('[data-slot="skeleton"]')
              .first()
              .evaluate((el) => getComputedStyle(el).animationName),
            "none",
          );
        }
        await capture("kit-" + state);
      }
      await page.evaluate(() =>
        sessionStorage.setItem("footpass.session.v2", "sentinel"),
      );
      for (const state of ["ready", "loading", "empty", "error"]) {
        await page.goto(url + "/matches?demo=1&state=" + state);
        await page
          .getByText(
            {
              ready: /View match/,
              loading: /Loading matches/,
              empty: /No upcoming matches are available/,
              error: /Could not load matches/,
            }[state],
          )
          .first()
          .waitFor();
        await capture("demo-" + state);
      }
      await page.goto(url + "/?demo=1&role=GUEST&state=empty");
      await page.getByText("No matches are scheduled for the next seven days.").waitFor();
      await capture("week-empty");
      await page.getByRole("link", { name: "See all matches" }).click();
      await page.getByRole("combobox", { name: "Team" }).waitFor();
      assert.equal(
        await page.locator("main").evaluate((el) => getComputedStyle(el).transform),
        "none",
      );
      await page.goto(url + "/matches?demo=1&from=2028-02-28");
      const from = page.getByLabel("From", { exact: true });
      const openCalendar = page.getByRole("button", { name: "Choose from date" });
      await openCalendar.press("Enter");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Enter");
      assert.equal(await from.inputValue(), "2028-02-29");
      assert.equal(
        await from.evaluate((el) => new FormData(el.form).get("from")),
        "2028-02-29",
      );
      await openCalendar.press("Enter");
      await page.getByRole("button", { name: "Next month" }).click();
      await capture("calendar");
      await page.keyboard.press("Escape");
      assert.equal(await from.inputValue(), "2028-02-29");
      await openCalendar.press("Enter");
      await page.getByRole("button", { name: "Clear", exact: true }).click();
      assert.equal(await from.inputValue(), "");
      const nav = page.getByRole("navigation", { name: "Main" });
      const toggle = nav.getByRole("button", { name: "Menu" });
      if (await toggle.isVisible()) {
        const drawer = nav.getByRole("dialog", { name: "Navigation" });
        await toggle.press("Enter");
        await drawer.waitFor();
        assert(
          await drawer.evaluate(
            (el) => el.matches(":modal") && el.contains(document.activeElement),
          ),
        );
        await page.keyboard.press("Escape");
        await drawer.waitFor({ state: "hidden" });
        assert(await toggle.evaluate((el) => document.activeElement === el));
        await toggle.press("Enter");
        await drawer.waitFor();
        await capture("drawer");
      }
      const resale = nav.getByRole("link", { name: "Resale", exact: true });
      await resale.press("Enter");
      await nav.locator("dialog").waitFor({ state: "detached" });
      await nav
        .locator('a[aria-current="page"][title="Resale"]')
        .waitFor({ state: "attached" });
      if (await toggle.isVisible())
        await nav.locator('button[aria-expanded="false"]').waitFor();
      await page.goto(url + "/matches/1?demo=1");
      const zone = page.locator('[data-zone="2"]');
      const east = page.getByRole("button", { name: /East.*DH/ });
      await zone.locator("path").nth(7).hover();
      assert.equal(await zone.getAttribute("opacity"), "1");
      await zone.locator("path").nth(7).click();
      assert.equal(await east.getAttribute("aria-pressed"), "true");
      const seat = page.getByRole("button", { name: /Row A, seat 1,/ });
      await seat.click();
      await page.getByText(/Schematic stadium map/).waitFor();
      const legend = page.getByRole("group", { name: "Seat availability key" });
      for (const label of [
        "Available",
        "Selected",
        "Your reservation",
        "Temporarily held",
        "Unavailable",
        "Sold",
      ])
        await legend.getByText(label, { exact: true }).waitFor();
      assert.match(await seat.getAttribute("aria-label"), /Selected/);
      await capture("seat-selection");
      assert.match(
        await page.getByTestId("selection-summary").textContent(),
        /125\.00\s*DH/,
      );
      await east.focus();
      await page.keyboard.press("Enter");
      assert.equal(await seat.getAttribute("aria-pressed"), "true");
      await page.getByRole("button", { name: /North.*DH/ }).press("Enter");
      const changeZone = page.getByRole("dialog", { name: "Change zone?" });
      await changeZone.getByRole("button", { name: "Change zone" }).click();
      await changeZone.waitFor({ state: "detached" });
      await page
        .getByTestId("selection-summary")
        .getByText("0 seats", { exact: true })
        .waitFor();
      for (const role of ["ADMIN", "MANAGEMENT"]) {
        await page.goto(url + "/matches/1?demo=1&role=" + role);
        await page
          .getByRole("heading", { name: "Zone prices and availability" })
          .waitFor();
        assert.equal(await page.getByTestId("selection-summary").count(), 0);
        assert.equal(await page.getByText(/Add to cart|Reserve seats/).count(), 0);
      }
      await page.goto(url + "/login?demo=1&role=GUEST");
      for (const mode of ["login", "register"]) {
        if (mode === "register")
          await page.getByRole("link", { name: "Create an account" }).click();
        await page.getByLabel("Email", { exact: true }).waitFor();
        const artwork = page.locator("main aside img");
        await artwork.evaluate((el) => el.decode());
        assert.equal(
          await artwork.getAttribute("src"),
          mode === "login" ? "/auth.svg" : "/auth-register.svg",
        );
        assert.equal(await artwork.isVisible(), width > 800);
        await capture(mode);
      }
      await page.goto(url + "/ui-kit");
      assert.equal(
        await page.evaluate(() => sessionStorage.getItem("footpass.session.v2")),
        "sentinel",
      );
      console.log("PASS: kit and demo at", width);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await server.close();
  }
}
check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
