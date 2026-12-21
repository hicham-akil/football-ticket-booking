const { chromium } = require("playwright");
const { existsSync } = require("node:fs");
const assert = require("node:assert/strict");
const future = (minutes) =>
  new Date(Date.now() + minutes * 60000).toISOString().replace(/Z$/, "");
const match = {
  id: 1,
  competitionName: "League",
  homeTeamName: "Rabat FC",
  awayTeamName: "Atlas FC",
  stadiumName: "Test stadium",
  kickoffAt: future(200),
  status: "TIMED",
  published: true,
};
const seats = [1, 2].map((id) => ({
  id,
  matchId: 1,
  zoneId: 2,
  zoneName: "North",
  seatRow: "A",
  seatNumber: id,
  price: 100,
  status: "AVAILABLE",
}));
let order = null,
  tickets = [],
  listing = null,
  seq = 0,
  refreshes = 0,
  locks = 0,
  sold = false,
  payments = 0,
  checks = 0,
  offline = false,
  force401 = false;
const pageOf = (content) => ({
  content,
  page: 0,
  size: 100,
  totalPages: 1,
  totalElements: content.length,
  first: true,
  last: true,
});
const account = (email, role = "SUPPORTER") => ({
  id: 11,
  firstName: "Test",
  lastName: "FootPass",
  email,
  role,
  accessToken: "fixture-access-" + ++seq,
  refreshToken: "fixture-refresh-" + seq,
});
(async () => {
  const { createServer } = await import("vite");
  // Use this checkout's source even when Docker occupies the usual dev port.
  const server = await createServer({
    configFile: false,
    esbuild: { jsx: "automatic" },
    plugins: [(await import("@tailwindcss/vite")).default()],
    root: require("node:path").resolve(__dirname, ".."),
    server: { host: "127.0.0.1", port: 0, hmr: false },
  });
  const chrome =
    process.env.CHROMIUM_PATH ||
    [
      process.env.PROGRAMFILES + "/Google/Chrome/Application/chrome.exe",
      process.env["PROGRAMFILES(X86)"] +
        "/Microsoft/Edge/Application/msedge.exe",
    ].find(existsSync);
  const browser = await chromium.launch({
    headless: true,
    executablePath: chrome,
  });
  const width = Number(process.env.SMOKE_WIDTH || 1440);
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  const errors = [];
  const registrations = [];
  const resaleRequests = [];
  let pagedSeats = false;
  const publications = [];
  const venues = [
    { id: 7, name: "City Stadium", city: "Rabat", country: "MA" },
    { id: 8, name: "City Stadium", city: "Tangier", country: "MA" },
  ];
  const draftMatch = {
    ...match, id: 2, published: false, stadiumName: "City Stadium",
    stadiumCountry: "MA", stadiumCity: "Rabat",
  };
  const north = { id: 21, stadiumId: 7, name: "North", totalSeats: 50 };
  const east = { id: 31, stadiumId: 8, name: "East", totalSeats: 100 };
  let eastZones = [east];
  let checkIns = 0;
  const buyerListing = {
    ...match, id: 8, matchId: 1, ticketId: 20, sellerId: 12, price: 90,
    status: "ACTIVE", buyerId: null, reservedUntil: null, paymentStatus: "NOT_ATTEMPTED",
  };
  let reserveCount = 0, failListingRead = false, holdRead = false, releaseRead;
  const resalePayments = [];
  let withdrawals = 0;
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (message) => {
    if (message.type() !== "error") return;
    const url = message.location().url;
    const text = message.text();
    // Expected fixture failures exercise conflicts, reconciliation and token renewal.
    if (
      /409|ERR_FAILED/.test(text) &&
      url.endsWith("/api/matches/1/seats/lock")
    )
      return;
    if (/ERR_FAILED/.test(text) && /\/api\/orders\/7(\/pay)?$/.test(url))
      return;
    if (/401/.test(text) && url.includes("/api/orders?")) return;
    if (/401/.test(text) && url.endsWith("/api/auth/login")) return;
    if (/ERR_FAILED/.test(text) && /\/api\/resale\/8(\/pay)?$/.test(url)) return;
    if (/ERR_FAILED/.test(text) && url.endsWith("/api/resale/9/withdraw")) return;
    if (/ERR_FAILED/.test(text) && url.endsWith("/api/tickets/validate-qr")) return;
    errors.push(text + " " + url);
  });
  const profile = {
    firstName: "Test",
    lastName: "FootPass",
    email: "test@example.com",
  };
  await p.route(
    (url) => url.pathname.startsWith("/api/"),
    async (r) => {
      const req = r.request(),
        u = new URL(req.url()),
        path = u.pathname.slice(4),
        method = req.method();
      const body = req.postData() ? req.postDataJSON() : null;
      const ok = (data, status = 200) =>
        r.fulfill({
          status,
          contentType: "application/json",
          body: JSON.stringify({ message: "OK", data }),
        });
      const empty = () => r.fulfill({ status: 204, body: "" });
      if (
        method === "POST" &&
        ["/auth/login", "/auth/register"].includes(path)
      ) {
        assert.equal(typeof body.password, "string");
        if (path === "/auth/login" && body.email === "rejected@example.com") {
          return r.fulfill({ status: 401, json: { message: "Invalid credentials" } });
        }
        if (path === "/auth/register") registrations.push(body);
        return ok(
          account(
            body.email,
            body.email.startsWith("admin")
              ? "ADMIN"
              : body.email.startsWith("manager")
                ? "MANAGEMENT"
                : "SUPPORTER",
          ),
          path.endsWith("register") ? 201 : 200,
        );
      }
      if (path === "/auth/refresh") {
        refreshes++;
        assert.ok(body.refreshToken.startsWith("fixture-refresh-"));
        return ok(account("test@example.com"));
      }
      if (path === "/auth/logout") {
        assert.ok(
          req.headers()["x-refresh-token"].startsWith("fixture-refresh-"),
        );
        return empty();
      }
      if (path === "/users/me") {
        assert.ok(
          req.headers().authorization.startsWith("Bearer fixture-access-"),
        );
        if (method === "PATCH") {
          assert.deepEqual(body, {
            firstName: "Alex",
            lastName: "FootPass",
            phone: "",
          });
          Object.assign(profile, body);
        }
        return ok(profile);
      }
      if (path === "/tickets/21") return ok(tickets[0]);
      if (path === "/tickets/22") return ok(tickets[1]);
      if (path === "/resale/9") return ok(listing);
      if (path === "/resale/8") {
        assert.equal(method, "GET");
        if (failListingRead) return r.abort("failed");
        const snapshot = { ...buyerListing };
        if (holdRead) {
          holdRead = false;
          await new Promise((resolve) => { releaseRead = resolve; });
        }
        return ok(snapshot);
      }
      if (path === "/resale/8/reserve") {
        assert.equal(method, "POST");
        reserveCount++;
        Object.assign(buyerListing, {
          status: "RESERVED", buyerId: 11, reservedUntil: future(10),
        });
        return ok(buyerListing);
      }
      if (path === "/resale/8/pay") {
        assert.equal(method, "POST");
        assert.deepEqual(Object.keys(body).sort(), ["accepted", "paymentReference"]);
        assert.equal(body.paymentReference.length, 36);
        resalePayments.push(body.accepted);
        if (!body.accepted) {
          buyerListing.paymentStatus = "DECLINED";
          return ok(buyerListing);
        }
        // The server commits the sale but the client loses the response.
        Object.assign(buyerListing, {
          status: "SOLD", reservedUntil: null, paymentStatus: "ACCEPTED",
        });
        failListingRead = true;
        return r.abort("failed");
      }
      if (path === "/matches") {
        if (u.searchParams.get("published") === "false")
          return ok(pageOf(draftMatch.published ? [] : [draftMatch]));
        return ok(pageOf([match]));
      }
      if (path === "/stadiums") return ok(pageOf(venues));
      if (path === "/stadiums/7/zones") return ok(pageOf([north]));
      if (path === "/stadiums/8/zones") return ok(pageOf(eastZones));
      if (path === "/matches/2") return ok(draftMatch);
      if (path === "/admin/matches/2/publish") {
        assert.equal(method, "POST");
        publications.push(body);
        draftMatch.published = true;
        return ok({ matchId: 2, seatsCreated: 100, maxTicketsPerUser: 4 });
      }
      if (path === "/teams" || path === "/competitions")
        return ok(pageOf([]));
      if (path === "/matches/1") return ok(match);
      if (path === "/matches/1/zones")
        return ok(
          pageOf([
            {
              zoneId: 2,
              zoneName: "North",
              price: 100,
              totalSeats: 2,
              availableSeats: 2,
              lockedSeats: 0,
              soldSeats: 0,
            },
          ]),
        );
      if (path === "/matches/1/seats") {
        assert.equal(u.searchParams.get("zoneId"), "2");
        if (pagedSeats) {
          const page = Number(u.searchParams.get("page"));
          return ok({ ...pageOf([seats[page]]), page, totalPages: 2, last: page === 1 });
        }
        return ok(
          pageOf(sold ? [seats[0], { ...seats[1], status: "SOLD" }] : seats),
        );
      }
      if (path === "/matches/1/seats/lock") {
        assert.equal(method, "POST");
        assert.deepEqual(body, { seatIds: [1, 2] });
        locks++;
        if (locks === 1) {
          sold = true;
          return r.fulfill({
            status: 409,
            json: { message: "Seat 2 is not available" },
          });
        }
        if (locks === 2) return r.abort("failed");
        const lockExpiresAt = future(10);
        return ok({
          matchId: 1,
          lockExpiresAt,
          seats: [...seats]
            .reverse()
            .map((s) => ({ ...s, status: "LOCKED", lockExpiresAt })),
        });
      }
      if (path === "/orders" && method === "POST") {
        assert.deepEqual(body, { matchId: 1, seatIds: [1, 2] });
        order = {
          id: 7,
          userId: 11,
          matchId: 1,
          homeTeamName: match.homeTeamName,
          awayTeamName: match.awayTeamName,
          orderedAt: new Date().toISOString().replace(/Z$/, ""),
          kickoffAt: match.kickoffAt,
          status: "PENDING",
          paymentStatus: "NOT_ATTEMPTED",
          totalAmount: 200,
          items: seats.map((s) => ({ ...s, seatId: s.id })),
        };
        return ok({ ...order, orderedAt: null }, 201);
      }
      if (path === "/orders/7" && method === "GET") {
        checks++;
        return offline ? r.abort("failed") : ok(order);
      }
      if (path === "/orders/7/pay" && method === "POST") {
        payments++;
        assert.deepEqual(Object.keys(body).sort(), [
          "accepted",
          "paymentReference",
        ]);
        assert.equal(body.paymentReference.length, 36);
        if (payments === 1) {
          offline = true;
          return r.abort("failed");
        }
        if (body.accepted) {
          order.status = "PAID";
          order.paymentStatus = "ACCEPTED";
          tickets = seats.map((s) => ({
            ...s,
            id: s.id + 20,
            orderId: 7,
            homeTeamName: match.homeTeamName,
            awayTeamName: match.awayTeamName,
            kickoffAt: match.kickoffAt,
            status: "VALID",
            qrToken: "fixture-qr-" + s.id,
            originalPrice: 100,
          }));
        } else order.paymentStatus = "DECLINED";
        return ok(order);
      }
      if (path === "/orders" && method === "GET") {
        if (force401) {
          force401 = false;
          return r.fulfill({
            status: 401,
            contentType: "application/json",
            body: '{"message":"expired"}',
          });
        }
        return ok(pageOf(order ? [order] : []));
      }
      if (path === "/tickets/me") {
        const status = u.searchParams.get("status");
        return ok(pageOf(tickets.filter((ticket) => !status || ticket.status === status)));
      }
      if (path === "/resale" && method === "POST") {
        resaleRequests.push(body);
        assert.deepEqual(body, { ticketId: 22, price: 90 });
        const t = tickets.find((t) => t.id === body.ticketId);
        t.status = "FOR_SALE";
        listing = {
          id: 9,
          ticketId: t.id,
          sellerId: 11,
          status: "ACTIVE",
          price: 90,
          matchId: 1,
          homeTeamName: match.homeTeamName,
          awayTeamName: match.awayTeamName,
          kickoffAt: match.kickoffAt,
        };
        return ok(listing, 201);
      }
      if (path === "/resale/me" || path === "/resale")
        return ok(pageOf(listing ? [listing] : []));
      if (path === "/resale/9/withdraw") {
        assert.equal(method, "POST");
        if (++withdrawals === 1) return r.abort("failed");
        listing.status = "WITHDRAWN";
        tickets.find((ticket) => ticket.id === listing.ticketId).status = "VALID";
        return ok(listing);
      }
      if (path === "/tickets/validate-qr") {
        assert.equal(method, "POST");
        assert.deepEqual(Object.keys(body), ["qrToken"]);
        checkIns++;
        if (body.qrToken === "offline") return r.abort("failed");
        if (body.qrToken === "invalid") {
          return ok({ valid: false, message: "Invalid QR code", status: null });
        }
        assert.equal(body.qrToken, "fixture-qr-1");
        const ticket = tickets.find((t) => t.qrToken === body.qrToken);
        const valid = ticket.status === "VALID";
        ticket.status = "USED";
        return ok({
          valid,
          message: valid ? "Ticket validated and checked in" : "Ticket is not valid (status: USED)",
          status: ticket.status,
          ticketId: ticket.id,
          matchId: match.id,
          zoneName: "North",
          seatRow: 3,
          seatNumber: 1,
        });
      }
      console.log("Unmocked:", method, path);
      return r.fulfill({
        status: 404,
        contentType: "application/json",
        body: '{"message":"Test fixture missing"}',
      });
    },
  );
  try {
    await server.listen();
    const root = server.resolvedUrls.local[0];
    const signOut = p.getByRole("button", { name: "Sign out" });
    async function login(email = "test@example.com") {
      await p.waitForURL(root + "login");
      await p.getByLabel("Email", { exact: true }).fill(email);
      await p.getByLabel("Password", { exact: true }).fill("Example123!");
      await p.getByRole("button", { name: "Continue" }).click();
    }

    // A failed attempt and a reload must keep the same history entry.
    await p.goto(root);
    await p.getByRole("link", { name: "View match" }).waitFor();
    const orders = root + "orders?page=2#past";
    await p.goto(orders);
    await login("rejected@example.com");
    await p.getByRole("alert").getByText("Invalid credentials").waitFor();
    assert.equal(p.url(), root + "login");
    await p.reload();
    await login();
    await signOut.waitFor();
    assert.equal(p.url(), orders);
    await p.getByRole("heading", { name: "My orders" }).waitFor();
    await p.goBack();
    await p.waitForURL(root);
    await p.goForward();
    await p.waitForURL(orders);
    await signOut.click();
    await login();
    await p.waitForURL(root + "matches");
    await signOut.click();
    await p.getByRole("link", { name: "Sign in" }).waitFor();

    for (const [path, email, expected] of [
      ["admin", "test@example.com", "matches"],
      ["tickets", "admin@example.com", "admin"],
      ["kpi?report=1#sales", "manager@example.com", "kpi?report=1#sales"],
      ["profile", "admin@example.com", "profile"],
    ]) {
      await p.goto(root + path);
      await login(email);
      await signOut.waitFor();
      assert.equal(p.url(), root + expected);
      await signOut.click();
      await p.getByRole("link", { name: "Sign in" }).waitFor();
    }

    await p.goto(root + "login");
    await p.evaluate(() => {
      history.replaceState({ ...history.state, usr: { from: "//example.invalid" } }, "");
    });
    await p.reload();
    await login();
    await p.waitForURL(root + "matches");
    await signOut.click();
    await p.getByRole("link", { name: "Sign in" }).waitFor();

    const matchUrl = root + "matches/1?zone=2#seats";
    pagedSeats = true;
    await p.goto(matchUrl);
    await p.getByRole("button", { name: /Row A, seat 1/ }).click();
    await p.getByRole("button", { name: "Next" }).click();
    await p.getByRole("button", { name: /Row A, seat 2/ }).click();
    await p.getByTestId("selection-summary").getByText("2 seats").waitFor();
    await p.getByRole("link", { name: "Sign in as a supporter" }).click();
    const freshSeats = p.waitForResponse((r) =>
      r.url().includes("/api/matches/1/seats?") && r.ok(),
    );
    await login();
    await p.waitForURL(matchUrl);
    await freshSeats;
    await p.getByTestId("selection-summary").getByText("2 seats").waitFor();
    pagedSeats = false;
    await p.getByRole("button", { name: "Reserve seats" }).waitFor();
    await signOut.click();
    await p.getByRole("link", { name: "Sign in as a supporter" }).waitFor();
    console.log("PASS: login retry, history, role restrictions, safe redirects and fresh seats.");

    await p.goto(root + "cart");
    await p.waitForURL(root + "login");
    await p.getByRole("button", { name: "Create an account" }).click();
    await p.getByLabel("First name").waitFor();
    const phone = p.getByLabel("Phone (optional)");
    const submit = p.getByRole("button", { name: "Continue" });
    async function fillRegistration() {
      await p.getByLabel("First name").fill("Test");
      await p.getByLabel("Last name").fill("Supporter");
      await p.getByLabel("Email", { exact: true }).fill("new@example.com");
      await p.getByLabel("Password", { exact: true }).fill("Example123!");
    }
    await fillRegistration();
    for (const value of [
      "+212612345678", "+212712345678", "+212522123456",
      "+33612345678", "+14155552671", "+12", "+123456789012345", "",
    ]) {
      await phone.fill(value);
      assert.equal(await phone.evaluate((el) => el.checkValidity()), true, value);
    }
    for (const value of [
      "+", "+1", "+1234567890123456", "+012345678", "0612345678",
      "00212612345678", "\\12345678", "++212612345678", "+212 612345678",
      "+33-612345678", "+12a", " ", " +12", "+12 ",
    ]) {
      await phone.fill(value);
      await submit.click();
      assert.equal(await phone.evaluate((el) => el.validity.patternMismatch), true, value);
      assert.equal(await phone.evaluate((el) => el.validationMessage),
        "Enter + followed by 2 to 15 digits, starting with a nonzero digit. Example: +212612345678.");
      assert.equal(await phone.inputValue(), value);
      assert.equal(await phone.evaluate((el) => el === document.activeElement), true);
    }
    assert.equal(registrations.length, 0);
    // Correct the invalid entry, then repeat registration without a phone.
    for (const value of ["+212612345678", ""]) {
      if (!value) {
        await p.getByRole("button", { name: "Create an account" }).click();
        await fillRegistration();
      }
      await phone.fill(value);
      assert.equal(await phone.evaluate((el) => el.validationMessage), "");
      await submit.click();
      await p.waitForURL(root + (value ? "cart" : "matches"));
      const body = registrations.at(-1);
      if (value) assert.equal(body.phone, value);
      else assert.equal(Object.hasOwn(body, "phone"), false);
      await p.getByRole("button", { name: "Sign out" }).click();
      await p.getByRole("link", { name: "Sign in" }).click();
    }
    assert.equal(registrations.length, 2);
    console.log("PASS: registration phone formats, errors, correction and optional payload.");
    await p.goto(root + "missing-page");
    await p.getByRole("heading", { name: "Page not found" }).waitFor();
    await p.goto(root);
    await p.getByRole("link", { name: "View match" }).waitFor();
    const layout = await p.evaluate(() => {
      const header = getComputedStyle(document.querySelector("header"));
      const cards = document.querySelector("article").parentElement;
      return {
        lang: document.documentElement.lang,
        background: getComputedStyle(document.body).backgroundColor,
        stadium: header.backgroundImage.includes("stadium.svg"),
        columns: getComputedStyle(cards).gridTemplateColumns.split(" ").length,
        nav: getComputedStyle(document.querySelector("nav")).position,
      };
    });
    assert.deepEqual(layout, {
      lang: "en",
      background: "rgb(11, 11, 11)",
      stadium: true,
      columns: width <= 520 ? 1 : width <= 900 ? 2 : 4,
      nav: width <= 900 ? "static" : "sticky",
    });
    await p.getByRole("link", { name: "Sign in" }).click();
    await p.getByLabel("Email", { exact: true }).fill("test@example.com");
    await p.getByLabel("Password", { exact: true }).fill("Example123!");
    await p.getByRole("button", { name: "Continue" }).click();
    await p.waitForURL(root + "matches");
    await p.getByRole("link", { name: "Profile" }).click();
    await p.getByLabel("First name").fill("Alex");
    await p.getByRole("button", { name: "Save" }).click();
    await p.getByText("Profile updated.").waitFor();
    await p.goto(root + "resale/8");
    const hold = p.getByRole("button", { name: "Reserve for 10 minutes" });
    const approve = p.getByRole("button", { name: "Simulate approved payment" });
    const decline = p.getByRole("button", { name: "Simulate declined payment" });
    const refreshListing = () => p.evaluate(() => window.dispatchEvent(new Event("focus")));
    const clickTwice = (button) => button.evaluate((el) => {
      el.click();
      el.click();
    });
    await hold.waitFor();
    // Leave an ACTIVE read pending while the reservation commits.
    holdRead = true;
    const pendingRead = p.waitForRequest((r) => r.url().endsWith("/api/resale/8"));
    await refreshListing();
    await pendingRead;
    await clickTwice(hold);
    await approve.waitFor();
    releaseRead();
    assert.equal(reserveCount, 1);
    await clickTwice(decline);
    const declined = p.getByText("Payment declined. Check your reservation.");
    await declined.waitFor();
    assert.deepEqual(resalePayments, [false]);

    buyerListing.buyerId = 13;
    await refreshListing();
    await approve.waitFor({ state: "hidden" });
    assert.equal(await declined.count(), 0);
    await p.getByRole("article").getByText("RESERVED", { exact: true }).waitFor();
    assert.equal(await p.getByText("Time left", { exact: false }).count(), 0);
    buyerListing.buyerId = 11;
    buyerListing.reservedUntil = future(-1);
    buyerListing.price = 85;
    await refreshListing();
    await p.getByRole("article").getByText(/85\.00/).waitFor();
    assert.equal(await approve.count(), 0);
    assert.equal(await hold.count(), 0);
    Object.assign(buyerListing, { status: "ACTIVE", buyerId: null, reservedUntil: null });
    await refreshListing();
    await hold.click();
    await approve.waitFor();
    assert.equal(await declined.count(), 0);
    await clickTwice(approve);
    await p.getByRole("button", { name: "Try again" }).waitFor();
    await p.getByText(/Outcome unknown/).waitFor();
    assert.equal(await approve.count(), 0);
    const purchased = p.getByText("Purchase confirmed. Check your tickets.");
    assert.equal(await purchased.count(), 0);
    failListingRead = false;
    await p.getByRole("button", { name: "Try again" }).click();
    await purchased.waitFor();
    await p.getByRole("article").getByText("SOLD", { exact: true }).waitFor();
    await p.reload();
    await purchased.waitFor();
    assert.deepEqual(resalePayments, [false, true]);
    assert.equal(reserveCount, 2);
    console.log("PASS: resale refresh race, buyer change, expiry, decline, lost response and sale.");
    await p.goto(root + "admin");
    await p.getByRole("heading", { name: "Access denied" }).waitFor();
    await p.goto(root + "login");
    await p.waitForURL(root + "matches");
    await p.getByRole("link", { name: "View match" }).click();
    await p.waitForURL(root + "matches/1");
    await p.getByRole("button", { name: /Row A, seat 1/ }).click();
    await p.getByRole("button", { name: /Row A, seat 2/ }).click();
    const reserve = p.getByRole("button", { name: "Reserve seats" });
    const seat1 = p.getByRole("button", { name: /Row A, seat 1/ });
    const seat2 = p.getByRole("button", { name: /Row A, seat 2/ });
    const summary = p.getByTestId("selection-summary");
    const seatStyle = await seat1.evaluate((seat) => ({
      color: getComputedStyle(seat).backgroundColor,
      columns: getComputedStyle(
        document.querySelector("aside").parentElement,
      ).gridTemplateColumns.split(" ").length,
    }));
    assert.deepEqual(seatStyle, {
      color: "rgb(59, 130, 246)",
      columns: width <= 760 ? 1 : 2,
    });
    await reserve.click();
    await p.getByText(/Reservation declined/).waitFor();
    await p.getByText(/Some seats are no longer available/).waitFor();
    assert.equal(await seat1.getAttribute("aria-pressed"), "true");
    assert.equal(await seat2.isDisabled(), true);
    assert.equal(await summary.locator("strong").textContent(), "1 seat");
    assert.match(await summary.locator("span").textContent(), /MAD\s*100\.00/);
    sold = false;
    await seat2.click();
    await reserve.click();
    await p.getByText(/Reservation unconfirmed/).waitFor();
    await summary.getByText("2 seats").waitFor();
    assert.match(await summary.locator("span").textContent(), /MAD\s*200\.00/);
    assert.equal(locks, 2);
    await reserve.click();
    await p.getByRole("heading", { name: "My cart" }).waitFor();
    assert.equal(locks, 3);
    assert.match(
      await p.getByRole("heading", { name: /Total/ }).textContent(),
      /200/,
    );
    await p.reload();
    await p.getByRole("button", { name: "Create order" }).click();
    const accept = p.getByRole("button", { name: "Simulate approved payment" });
    const verify = p.getByRole("button", { name: "Check order status" });
    await accept.click();
    await verify.waitFor();
    assert.equal(await accept.isDisabled(), true);
    await p.reload();
    await verify.waitFor();
    assert.equal(await accept.isDisabled(), true);
    offline = false;
    await verify.click();
    await p
      .getByText("Order pending. You can try again before it expires.")
      .waitFor();
    assert.equal(payments, 1);
    assert.equal(checks, 3);
    await p.getByRole("button", { name: "Simulate declined payment" }).click();
    await p
      .getByText(
        "Payment declined. You can try again before the order expires.",
      )
      .waitFor();
    await p.getByRole("button", { name: "Simulate approved payment" }).click();
    await p.getByText("Payment confirmed. Your tickets are ready.").waitFor();
    await p.getByRole("link", { name: "My tickets", exact: true }).click();
    assert.equal(payments, 3);
    await p.getByRole("link", { name: "Ticket details" }).first().click();
    await p.waitForURL(root + "tickets/21");
    await p.locator("article svg").waitFor();
    tickets[0].status = "USED";
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.getByText(/QR code is unavailable/).waitFor();
    tickets[0].status = "VALID";
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.locator("article svg").waitFor();
    const resell = p.getByRole("button", { name: "Resell" });
    const price = p.getByLabel("Price (MAD)");
    await resell.click();
    await price.waitFor();
    await p.waitForURL(root + "tickets?resell=21");
    await p.getByText("Ticket #21 · North · A/1").waitFor();
    await p.goBack();
    await p.waitForURL(root + "tickets/21");
    await p.goForward();
    await price.waitFor();
    await price.fill("85");
    const offPageTicket = p.waitForResponse((r) => r.url().endsWith("/api/tickets/21"));
    await p.getByLabel("Status").selectOption("USED");
    await offPageTicket;
    await p.getByText("Ticket #21 · North · A/1").waitFor();
    assert.equal(await price.inputValue(), "85");
    await p.getByLabel("Status").selectOption("");
    await resell.first().waitFor();
    tickets[0].status = "CANCELLED";
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.getByText(/unavailable for resale/).waitFor();
    assert.equal(await price.count(), 0);
    tickets[0].status = "VALID";
    await p.getByRole("button", { name: "Close" }).click();
    await p.waitForURL(root + "tickets");
    assert.equal(await price.count(), 0);

    for (const query of ["", "?resell=", "?resell=bad", "?resell=21&resell=22"]) {
      await p.goto(root + "tickets" + query);
      await resell.first().waitFor();
      if (query) await p.getByRole("alert").waitFor();
      assert.equal(await price.count(), 0);
    }
    await p.getByRole("link", { name: "Tickets", exact: true }).click();
    await resell.first().click();
    await price.fill("75");
    await resell.nth(1).click();
    await p.getByText("Ticket #22 · North · A/2").waitFor();
    assert.equal(await price.inputValue(), "100");
    await p.reload();
    await p.getByText("Ticket #22 · North · A/2").waitFor();
    await price.fill("80");
    const refreshed = p.waitForResponse((r) => r.url().includes("/api/tickets/me?"));
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await refreshed;
    assert.equal(await price.inputValue(), "80");
    assert.equal(resaleRequests.length, 0);
    await p.getByLabel("Price (MAD)").fill("101");
    assert.equal(
      await p
        .getByRole("button", { name: "Publish", exact: true })
        .isDisabled(),
      true,
    );
    await p.getByLabel("Price (MAD)").fill("90");
    await p.getByRole("button", { name: "Publish", exact: true }).click();
    await p
      .getByText("The QR code is unavailable for this ticket status.")
      .waitFor();
    assert.deepEqual(resaleRequests, [{ ticketId: 22, price: 90 }]);
    await p.goto(root + "tickets?resell=22");
    await p.getByRole("alert").waitFor();
    assert.equal(await price.count(), 0);
    assert.equal(await resell.count(), 1);
    await p.getByRole("link", { name: "My listings", exact: true }).click();
    await p.waitForURL(root + "my-listings");
    await p.getByRole("link", { name: "Resale", exact: true }).click();
    await p.getByRole("link", { name: "View listing" }).click();
    await p.waitForURL(root + "resale/9");
    await p.getByRole("article").getByText("ACTIVE").waitFor();
    await signOut.click();
    await p.getByRole("article").getByRole("link", { name: "Sign in" }).click();
    const freshListing = p.waitForResponse((r) =>
      r.url().endsWith("/api/resale/9") && r.ok(),
    );
    await login();
    await p.waitForURL(root + "resale/9");
    await freshListing;
    await p.getByRole("article").getByText("ACTIVE").waitFor();
    await p.getByRole("link", { name: "Listings", exact: true }).click();
    const withdraw = p.getByRole("button", { name: "Withdraw listing" });
    await clickTwice(withdraw);
    await p.getByRole("alert").waitFor();
    assert.equal(withdrawals, 1);
    await withdraw.click();
    await p
      .getByRole("article")
      .getByText("WITHDRAWN", { exact: true })
      .waitFor();
    assert.equal(withdrawals, 2);
    assert.equal(await p.getByRole("alert").count(), 0);
    force401 = true;
    await p.getByRole("link", { name: "Orders", exact: true }).click();
    await p.getByText(/PAID · ACCEPTED/).waitFor();
    assert.equal(refreshes, 1);
    await p.getByRole("button", { name: "Sign out" }).click();
    await p.getByRole("link", { name: "Sign in" }).click();
    await p.getByLabel("Email", { exact: true }).fill("admin@example.com");
    await p.getByLabel("Password", { exact: true }).fill("Example123!");
    await p.getByRole("button", { name: "Continue" }).click();
    await p.waitForURL(root + "admin");
    await p.goto(root + "cart");
    await p.getByRole("heading", { name: "Access denied" }).waitFor();
    await p.goto(root + "admin");
    await p.getByRole("button", { name: "Matches and pricing" }).click();
    await p.getByRole("button", { name: "Set prices" }).click();
    await p.getByLabel("Ticket limit per user").waitFor();
    const publish = p.getByRole("button", { name: "Publish and generate seats" });
    const refreshMatch = p.getByRole("button", { name: "Refresh", exact: true });
    const northPrice = p.getByLabel(/North · 50 seats/);
    const eastPrice = p.getByLabel(/East · 100 seats/);
    await p.getByText("Assigned stadium: City Stadium · Rabat · MA").waitFor();
    await northPrice.fill("65");
    assert.equal(await eastPrice.count(), 0);
    draftMatch.stadiumCity = null;
    await refreshMatch.click();
    await p.getByText(/Multiple stadiums match/).waitFor();
    assert.equal(await publish.count(), 0);
    draftMatch.stadiumName = null;
    await refreshMatch.click();
    await p.getByText(/no assigned stadium/).waitFor();
    draftMatch.stadiumName = "City Stadium";
    draftMatch.stadiumCity = "Tangier";
    eastZones = [];
    await refreshMatch.click();
    await p.getByText(/No zones found/).waitFor();
    eastZones = [east, north];
    await refreshMatch.click();
    await p.getByText(/zones do not match/).waitFor();
    assert.equal(await publish.count(), 0);
    eastZones = [east];
    await refreshMatch.click();
    await eastPrice.waitFor();
    assert.equal(await northPrice.count(), 0);
    assert.equal(await eastPrice.inputValue(), "");
    await publish.click();
    await p.getByText(/Enter a price/).waitFor();
    await eastPrice.fill("75.50");
    draftMatch.stadiumCity = "Rabat";
    await publish.click();
    await p.getByText(/assigned stadium has changed/).waitFor();
    draftMatch.stadiumCity = "Tangier";
    eastZones = [east, { ...east, id: 32, name: "West" }];
    await publish.click();
    await p.getByText(/zone list has changed/).waitFor();
    assert.equal(publications.length, 0);
    eastZones = [east];
    const publishedList = p.waitForResponse((r) => r.url().includes("/api/matches?published=false"));
    await publish.evaluate((button) => { button.click(); button.click(); });
    await publishedList;
    await p.getByRole("button", { name: "Set prices" }).waitFor({ state: "hidden" });
    assert.deepEqual(publications, [
      { zonePrices: [{ zoneId: 31, price: 75.5 }], maxTicketsPerUser: 4 },
    ]);
    console.log("PASS: assigned stadium, incompatible and stale zones, publication payload.");
    const qrTab = p.getByRole("button", { name: "QR check-in" });
    await qrTab.click();
    const qrInput = p.getByLabel("Ticket QR code");
    const checkIn = p.getByRole("button", { name: "Check in and mark as used" });
    await p.getByText(/A successful check-in marks the ticket as used/).waitFor();
    assert.equal(await checkIn.isDisabled(), true);
    await qrInput.fill("  fixture-qr-1  ");
    assert.equal(checkIns, 0);
    await clickTwice(checkIn);
    const success = p.getByRole("heading", { name: "Valid ticket — check-in successful" });
    await success.waitFor();
    assert.equal(checkIns, 1);
    await p.getByText("Ticket #21 · Match #1").waitFor();
    await p.getByText("Zone North · Row 3 · Seat 1").waitFor();
    assert.equal(await qrInput.inputValue(), "");
    await qrInput.fill("fixture-qr-1");
    assert.equal(await success.count(), 0);
    await qrInput.press("Enter");
    await p.getByRole("heading", { name: "Already checked in" }).waitFor();
    await p.getByText(/Do not admit again/).waitFor();
    await qrInput.fill("invalid");
    await checkIn.click();
    await p.getByRole("heading", { name: "Invalid QR code" }).waitFor();
    assert.equal(await p.getByText(/Ticket #21/).count(), 0);
    await qrInput.fill("offline");
    await checkIn.click();
    await p.getByRole("alert").filter({ hasText: "Check-in not confirmed" }).waitFor();
    await p.getByText(/The check-in request failed/).waitFor();
    assert.equal(await qrInput.inputValue(), "offline");
    assert.equal(checkIns, 4);
    await qrInput.fill("invalid");
    assert.equal(await p.getByRole("alert").count(), 0);
    await checkIn.click();
    await p.getByRole("heading", { name: "Invalid QR code" }).waitFor();
    assert.equal(checkIns, 5);
    console.log("PASS: QR warning, check-in, repeat scan, invalid code and request recovery.");
    await p.getByRole("link", { name: "KPI", exact: true }).click();
    await p.getByText(/The PBIX file is stored/).waitFor();
    await p.getByRole("button", { name: "Sign out" }).click();
    await p.waitForURL(root + "login");
    await p.getByLabel("Email", { exact: true }).fill("manager@example.com");
    await p.getByLabel("Password", { exact: true }).fill("Example123!");
    await p.getByRole("button", { name: "Continue" }).click();
    await p.getByRole("heading", { name: "Management" }).waitFor();
    assert.equal(await p.getByRole("button", { name: "Users" }).count(), 0);
    await qrTab.click();
    await checkIn.waitFor();
    await p.getByRole("button", { name: "Teams" }).click();
    await p
      .getByRole("heading", { name: "Assign a stadium to a team" })
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS: sign-in, catalogue, seat selection, cart reload, checkout, payment recovery, decline and approval, resale cap, withdrawal, session refresh, staff QR and KPI fallback.",
    );
  } finally {
    await browser.close();
    await server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
