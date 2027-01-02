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
  maxTicketsPerUser: 2,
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
      process.env["PROGRAMFILES(X86)"] + "/Microsoft/Edge/Application/msedge.exe",
    ].find(existsSync);
  const browser = await chromium.launch({
    headless: true,
    executablePath: chrome,
  });
  const width = Number(process.env.SMOKE_WIDTH || 1440);
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  const errors = [];
  p.on("dialog", async (dialog) => {
    errors.push("Unexpected browser dialog: " + dialog.message());
    await dialog.dismiss();
  });
  const dialogButton = (title, name) =>
    p.getByRole("dialog", { name: title }).getByRole("button", { name, exact: true });
  const registrations = [];
  let rejectedLogins = 0;
  const loginGate = Promise.withResolvers();
  let logoutGate;
  const resaleRequests = [];
  let capabilitiesGate;
  let sandbox = true,
    soldOut = false;
  let zonesRemoved = false;
  let pagedSeats = false;
  let failTickets = false;
  let ticketGate, profileGate;
  let failProfile = false,
    failTeamOptions = false;
  const publications = [];
  let pricing;
  let draftQuote;
  let clubRating = 5;
  const batches = [];
  const venues = [
    { id: 7, name: "City Stadium", city: "Rabat", country: "MA" },
    { id: 8, name: "City Stadium", city: "Tangier", country: "MA" },
    {
      id: 9,
      name: "Stade Louis II",
      city: "Fontvieille",
      country: "Monaco",
      flagKey: "mc",
    },
  ];
  const draftMatch = {
    ...match,
    id: 2,
    published: false,
    stadiumName: "City Stadium",
    stadiumCountry: "MA",
    stadiumCity: "Rabat",
  };
  const north = { id: 21, stadiumId: 7, name: "North", totalSeats: 50 };
  const east = { id: 31, stadiumId: 8, name: "East", totalSeats: 100 };
  let eastZones = [east];
  let cancellations = 0;
  let checkIns = 0;
  const buyerListing = {
    ...match,
    id: 8,
    matchId: 1,
    ticketId: 20,
    sellerId: 12,
    price: 90,
    status: "ACTIVE",
    buyerId: null,
    reservedUntil: null,
    paymentStatus: "NOT_ATTEMPTED",
  };
  function listingView(row, signedIn) {
    const { id, matchId, homeTeamName, awayTeamName, kickoffAt, status, price } = row;
    const visible = { id, matchId, homeTeamName, awayTeamName, kickoffAt, status, price };
    if (!signedIn) return visible;
    const isSeller = row.sellerId === 11,
      isBuyer = row.buyerId === 11;
    return {
      ...visible,
      isSeller,
      isBuyer,
      canReserve: !isSeller && status === "ACTIVE",
      canWithdraw: isSeller && status === "ACTIVE",
      canPay: isBuyer && status === "RESERVED",
      ...(isBuyer
        ? { reservedUntil: row.reservedUntil, paymentStatus: row.paymentStatus }
        : {}),
    };
  }
  let reserveCount = 0,
    failListingRead = false,
    holdRead = false,
    releaseRead;
  const resalePayments = [];
  let withdrawals = 0;
  let interruptedKey;
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (message) => {
    if (message.type() !== "error") return;
    const url = message.location().url;
    const text = message.text();
    // Expected fixture failures exercise conflicts, reconciliation and token renewal.
    if (/409|ERR_FAILED/.test(text) && url.endsWith("/api/matches/1/seats/lock")) return;
    if (/ERR_FAILED/.test(text) && /\/api\/orders\/7(\/pay)?$/.test(url)) return;
    if (/ERR_FAILED/.test(text) && url.endsWith("/api/orders") && interruptedKey) return;
    if (/401/.test(text) && url.includes("/api/orders?")) return;
    if (/ERR_FAILED|403/.test(text) && url.includes("/api/tickets/me?")) return;
    if (/ERR_FAILED/.test(text) && url.includes("/api/teams?")) return;
    if (/ERR_FAILED/.test(text) && url.endsWith("/api/users/me")) return;
    if (/401/.test(text) && url.endsWith("/api/auth/login")) return;
    if (/ERR_FAILED/.test(text) && /\/api\/resale\/(viewer\/8|8\/pay)$/.test(url)) return;
    if (/ERR_FAILED/.test(text) && url.endsWith("/api/resale/9/withdraw")) return;
    if (/ERR_FAILED/.test(text) && url.endsWith("/api/tickets/validate-qr")) return;
    errors.push(text + " " + url);
  });
  const profile = {
    id: 11,
    role: "SUPPORTER",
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
      if (path === "/auth/forgot-password") return ok(null, 202);
      if (path === "/auth/reset-password") {
        assert.equal(body.code, "a".repeat(32));
        assert.equal(body.password, "Updated123!");
        return ok(null);
      }
      if (path === "/payments/capabilities") {
        if (capabilitiesGate) await capabilitiesGate.promise;
        return ok({ sandbox });
      }
      const empty = () => r.fulfill({ status: 204, body: "" });
      if (method === "POST" && ["/auth/login", "/auth/register"].includes(path)) {
        assert.equal(typeof body.password, "string");
        if (path === "/auth/login" && body.email === "rejected@example.com") {
          rejectedLogins++;
          await loginGate.promise;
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
        assert.ok(req.headers().authorization.startsWith("Bearer fixture-access-"));
        if (logoutGate) await logoutGate.promise;
        assert.ok(req.headers()["x-refresh-token"].startsWith("fixture-refresh-"));
        return empty();
      }
      if (path === "/users/me") {
        assert.ok(req.headers().authorization.startsWith("Bearer fixture-access-"));
        if (method === "PATCH") {
          assert.deepEqual(body, {
            firstName: "Alex",
            lastName: "FootPass",
            phone: "",
          });
          if (profileGate) await profileGate.promise;
          if (failProfile) return r.abort("failed");
          Object.assign(profile, body);
        }
        return ok(profile);
      }
      if (path === "/tickets/21") return ok(tickets[0]);
      if (path === "/tickets/22") return ok(tickets[1]);
      if (path === "/resale/8") return ok(listingView(buyerListing, false));
      if (path === "/resale/9") {
        assert.equal(req.headers().authorization, undefined);
        return ok(listingView(listing, false));
      }
      if (path === "/resale/viewer/9") {
        assert.ok(req.headers().authorization);
        return ok(listingView(listing, true));
      }
      if (path === "/resale/viewer/8") {
        assert.ok(req.headers().authorization);
        assert.equal(method, "GET");
        if (failListingRead) return r.abort("failed");
        const snapshot = listingView(buyerListing, true);
        if (holdRead) {
          holdRead = false;
          await new Promise((resolve) => {
            releaseRead = resolve;
          });
        }
        return ok(snapshot);
      }
      if (path === "/resale/8/reserve") {
        assert.equal(method, "POST");
        reserveCount++;
        Object.assign(buyerListing, {
          status: "RESERVED",
          buyerId: 11,
          reservedUntil: future(10),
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
          status: "SOLD",
          reservedUntil: null,
          paymentStatus: "ACCEPTED",
        });
        failListingRead = true;
        return r.abort("failed");
      }
      if (path === "/admin/team-popularity")
        return ok({
          teams: [
            {
              id: 66,
              name: "Manchester United FC",
              rating: clubRating,
              leagues: ["Premier League"],
              crestUrl: "/auth.svg",
            },
            { id: 81, name: "Barcelona", rating: 5, leagues: ["La Liga"] },
          ],
          factors: { 1: 0.8, 2: 0.9, 3: 1, 4: 1.2, 5: 1.4 },
        });
      if (path === "/admin/team-popularity/66") {
        assert.equal(method, "PUT");
        assert.deepEqual(body, { rating: 4, previous: 5 });
        clubRating = body.rating;
        return ok({ id: 66, name: "Manchester United FC", rating: clubRating });
      }
      if (path === "/admin/kpi/summary")
        return ok({
          revenue: 4321,
          ticketsSold: 31,
          fillRate: 15.5,
          cancellationRate: 0,
          ticketsResold: 2,
          resaleRate: 6.45,
        });
      if (path === "/matches") {
        if (
          u.searchParams.get("published") === "true" &&
          u.searchParams.get("size") === "20" &&
          u.searchParams.get("sort") === "kickoffAt,asc"
        )
          return ok(pageOf([match, draftMatch]));
        if (u.searchParams.get("published") === "false")
          return ok(pageOf(draftMatch.published ? [] : [draftMatch]));
        if (draftMatch.published && u.searchParams.get("published") === "true")
          return ok(pageOf([draftMatch]));
        return ok(pageOf([match]));
      }
      if (path === "/stadiums") {
        const term = u.searchParams.get("search");
        return ok(pageOf(term ? venues.filter((v) => v.city.includes(term)) : venues));
      }
      if (path === "/stadiums/7/zones") return ok(pageOf([north]));
      if (path === "/stadiums/8/zones") return ok(pageOf(eastZones));
      if (path === "/admin/matches/2/pricing") {
        const zone = draftMatch.stadiumCity === "Rabat" ? north : east;
        if (draftMatch.published) {
          if (method === "PUT") {
            assert.deepEqual(body, {
              zonePrices: [{ zoneId: 31, price: 60 }],
              pricingRevision: "published-1",
              automaticZoneIds: [31],
            });
            draftQuote = {
              revision: "published-2",
              published: true,
              zonePrices: [
                {
                  zoneId: 31,
                  name: "East",
                  category: "STANDARD",
                  price: 60,
                  automaticPrice: 60,
                  manual: false,
                },
              ],
            };
          }
          return ok(draftQuote);
        }
        if (method === "PUT") {
          assert.deepEqual(body, {
            zonePrices: [{ zoneId: 31, price: 85 }],
            pricingRevision: "auto-1",
            automaticZoneIds: [],
          });
          draftQuote = {
            revision: "draft-2",
            published: false,
            zonePrices: [
              {
                zoneId: 31,
                name: "East",
                category: "STANDARD",
                price: 85,
                automaticPrice: 60,
                manual: true,
              },
            ],
          };
        }
        return ok(
          draftQuote ?? {
            revision: "auto-1",
            published: false,
            zonePrices: [
              {
                zoneId: zone.id,
                name: zone.name,
                category: "STANDARD",
                price: 60,
                automaticPrice: 60,
                manual: false,
              },
            ],
          },
        );
      }
      if (path === "/admin/stadiums/8/pricing") {
        if (method === "PUT")
          pricing = {
            ...body,
            revision: "revision-1",
            zonePrices: body.zonePrices.map((line) => ({
              ...line,
              name: "East",
              rows: 10,
              seatsPerRow: 10,
            })),
          };
        return ok(pricing);
      }
      if (path === "/admin/matches/bulk-publish") {
        batches.push(body);
        draftMatch.published = true;
        return ok([{ matchId: 2, seatsCreated: 100 }]);
      }
      if (path === "/admin/sync/football-data") {
        if (method === "POST") return ok({ status: "ACCEPTED" });
        assert.equal(method, "GET");
        return ok({
          running: false,
          report: {
            matchesUpserted: 2,
            failedCompetitions: ["PL"],
            skippedDueToMissingToken: false,
          },
        });
      }
      if (path === "/admin/matches/2/sales") {
        assert.equal(method, "PATCH");
        assert.equal(body.paused, !draftMatch.salesPaused);
        draftMatch.salesPaused = body.paused;
        return r.fulfill({ status: 204 });
      }
      if (path === "/admin/matches/2/status") {
        assert.equal(method, "PATCH");
        assert.deepEqual(body, { status: "CANCELLED" });
        cancellations++;
        draftMatch.status = body.status;
        return ok(draftMatch);
      }
      if (path === "/matches/2") return ok(draftMatch);
      if (path === "/admin/matches/2/publish") {
        assert.equal(method, "POST");
        publications.push(body);
        draftMatch.published = true;
        return ok({ matchId: 2, seatsCreated: 100, maxTicketsPerUser: 4 });
      }
      if (path === "/teams" && failTeamOptions) return r.abort("failed");
      if (path === "/teams" || path === "/competitions") return ok(pageOf([]));
      if (path === "/matches/1") return ok(match);
      if (path === "/matches/1/zones" && zonesRemoved) return ok(pageOf([]));
      if (path === "/matches/1/zones")
        return ok(
          pageOf([
            {
              zoneId: 2,
              zoneName: "North",
              price: 100,
              totalSeats: 2,
              availableSeats: soldOut ? 0 : 2,
              lockedSeats: 0,
              soldSeats: 0,
            },
            {
              zoneId: 3,
              zoneName: "South",
              price: 90,
              totalSeats: 1,
              availableSeats: 0,
              lockedSeats: 0,
              soldSeats: 1,
            },
          ]),
        );
      if (path === "/matches/1/seats/suggestions") {
        assert.equal(method, "GET");
        assert.equal(u.searchParams.get("count"), "2");
        assert.equal(u.searchParams.get("zoneId"), "2");
        return ok([
          { id: 1, page: 0 },
          { id: 2, page: pagedSeats ? 1 : 0 },
        ]);
      }
      if (path === "/orders/holds") return ok([]);
      if (path === "/matches/1/seats") {
        assert.equal(u.searchParams.get("zoneId"), "2");
        if (pagedSeats) {
          const page = Number(u.searchParams.get("page"));
          return ok({ ...pageOf([seats[page]]), page, totalPages: 2, last: page === 1 });
        }
        return ok(pageOf(sold ? [seats[0], { ...seats[1], status: "SOLD" }] : seats));
      }
      if (path === "/matches/1/seats/lock") {
        assert.equal(method, "POST");
        assert.deepEqual(body, { seatIds: [1, 2], expectedPrices: { 1: 100, 2: 100 } });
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
        if (pagedSeats) {
          interruptedKey = req.headers()["idempotency-key"];
          assert.ok(interruptedKey);
          return r.abort("failed");
        }
        return ok({ ...order, orderedAt: null }, 201);
      }
      if (path === "/orders/by-request") {
        assert.equal(method, "GET");
        assert.equal(req.headers()["idempotency-key"], interruptedKey);
        return ok({ ...order, orderedAt: null });
      }
      if (path === "/orders/7" && method === "GET") {
        checks++;
        return offline ? r.abort("failed") : ok(order);
      }
      if (path === "/orders/7/pay" && method === "POST") {
        payments++;
        assert.deepEqual(Object.keys(body).sort(), ["accepted", "paymentReference"]);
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
            seatId: s.id,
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
        if (ticketGate) await ticketGate.promise;
        if (failTickets === "forbidden")
          return r.fulfill({ status: 403, json: { message: "Access denied." } });
        if (failTickets) return r.abort("failed");
        const status = u.searchParams.get("status");
        return ok(
          pageOf(tickets.filter((ticket) => !status || ticket.status === status)),
        );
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
      if (path === "/resale/purchases") {
        assert.ok(req.headers().authorization);
        return ok(
          pageOf(buyerListing.status === "SOLD" ? [listingView(buyerListing, true)] : []),
        );
      }
      if (path === "/resale/me" || path === "/resale/viewer" || path === "/resale") {
        const signedIn = path !== "/resale";
        assert.equal(!!req.headers().authorization, signedIn);
        return ok(pageOf(listing ? [listingView(listing, signedIn)] : []));
      }
      if (path === "/resale/9/withdraw") {
        assert.equal(method, "POST");
        if (++withdrawals === 1) return r.abort("failed");
        listing.status = "WITHDRAWN";
        tickets.find((ticket) => ticket.id === listing.ticketId).status = "VALID";
        return ok(listing);
      }
      if (path === "/tickets/validate-qr") {
        assert.equal(method, "POST");
        assert.deepEqual(Object.keys(body).sort(), ["matchId", "qrToken"]);
        assert.equal(body.matchId, match.id);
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
          message: valid
            ? "Ticket validated and checked in"
            : "Ticket is not valid (status: USED)",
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
    const primary = p.getByRole("navigation", { name: "Main" });
    const signOut = primary.getByRole("button", { name: "Sign out" });
    const menu = primary.getByRole("button", { name: "Menu" });
    const compact = width <= 900;

    async function openNavigation() {
      if (compact && (await menu.getAttribute("aria-expanded")) === "false") {
        await menu.click();
      }
    }

    async function chooseFilter(trigger, value) {
      await trigger.click();
      const listId = await trigger.getAttribute("aria-controls");
      assert.ok(listId, "The selected filter must control its own listbox");
      await p
        .locator('[id="' + listId + '"] [role="option"][data-value="' + value + '"]')
        .click();
    }
    async function followNavigation(name) {
      await openNavigation();
      await primary.getByRole("link", { name, exact: true }).click();
      if (compact) await primary.locator('button[aria-expanded="false"]').waitFor();
    }

    async function checkNavigation(role, current) {
      await primary.waitFor();
      assert.equal(await menu.isVisible(), compact);
      await openNavigation();
      const links = await primary
        .getByRole("link")
        .evaluateAll((items) =>
          items.map((item) => [item.textContent, item.getAttribute("href")]),
        );
      const destinations = [
        ["FootPass", "/"],
        ["Matches", "/matches"],
        ["Resale", "/resale"],
      ];
      if (!role) destinations.push(["Cart", "/cart"]);
      if (role === "SUPPORTER") {
        destinations.push(
          ["Cart", "/cart"],
          ["Orders", "/orders"],
          ["Tickets", "/tickets"],
          ["Listings", "/my-listings"],
        );
      } else if (role === "ADMIN" || role === "MANAGEMENT") {
        destinations.push(["Management", "/admin"], ["KPI", "/kpi"]);
      }
      destinations.push(role ? ["Profile", "/profile"] : ["Sign in", "/login"]);
      assert.deepEqual(links, destinations);
      assert.deepEqual(await primary.locator("a[aria-current]").allTextContents(), [
        current,
      ]);
      assert.equal(await signOut.isVisible(), Boolean(role));
      assert.equal(
        await primary.evaluate((nav) => nav.scrollWidth <= nav.clientWidth),
        true,
      );
      if (compact) await menu.click();
    }
    async function login(email = "test@example.com") {
      await p.waitForURL(root + "login");
      await p.getByLabel("Email", { exact: true }).fill(email);
      await p.getByLabel("Password", { exact: true }).fill("Example123!");
      await p.getByRole("button", { name: "Continue" }).click();
    }

    // Simulate a capped public response with out-of-order pages and a failed crest.
    const pages = [];
    const weekRequest = (url) =>
      url.pathname === "/api/matches" && url.searchParams.has("to");
    await p.route(weekRequest, async (route) => {
      const request = route.request();
      const params = new URL(request.url()).searchParams;
      const index = Number(params.get("page"));
      pages.push({ params, auth: request.headers().authorization });
      const row = {
        ...match,
        id: index + 1,
        availableSeats: 3,
        fromPrice: 350,
        kickoffAt: future(index === 0 ? 200 : 100),
        homeTeamCrestUrl: "/auth.svg",
        awayTeamCrestUrl: "data:image/svg+xml,<svg/>",
      };
      await route.fulfill({
        json: { data: { content: [row], last: index === 1, totalPages: 2 } },
      });
    });
    await p.goto(root);
    const weeklyRows = p.locator("#catalogue article");
    await weeklyRows.nth(1).waitFor();
    assert.deepEqual(
      pages.map(({ params }) => params.get("page")),
      ["0", "1"],
    );
    for (const { params, auth } of pages) {
      assert.equal(auth, undefined);
      assert.equal(params.get("published"), "true");
      assert.equal(params.get("size"), "100");
      assert.equal(
        Date.parse(params.get("to") + "Z") - Date.parse(params.get("from") + "Z"),
        604800000,
      );
    }
    assert.equal(
      await weeklyRows.first().getByRole("link").getAttribute("href"),
      "/matches/2",
    );
    await weeklyRows.first().locator('img[src="/auth.svg"]').waitFor();
    await weeklyRows.first().getByText("AF", { exact: true }).waitFor();
    await weeklyRows
      .first()
      .getByText(/3 seats available.*350/)
      .waitFor();
    await p.unroute(weekRequest);
    await p.route(weekRequest, (route) =>
      route.fulfill({ json: { data: { content: [], last: true, totalPages: 0 } } }),
    );
    await p.reload();
    await p.getByRole("heading", { name: "Next available matches" }).waitFor();
    await p.unroute(weekRequest);

    // The fixture can render before checkout capabilities arrive.
    capabilitiesGate = Promise.withResolvers();
    await p.goto(root);
    const hero = p.locator("main header");
    const viewMatch = { name: "View match", exact: true };
    const catalogueMatch = p.locator("#catalogue article").getByRole("link", viewMatch);
    await hero.getByRole("link", viewMatch).waitFor();
    await catalogueMatch.waitFor();
    assert.equal(await catalogueMatch.getAttribute("href"), "/matches/1");
    capabilitiesGate.resolve();
    capabilitiesGate = null;
    await hero.getByRole("link", { name: "Reserve now", exact: true }).waitFor();
    await checkNavigation(null, "Matches");
    assert.equal(await p.locator("html").getAttribute("lang"), "en");
    const kickoff = await p.locator("#catalogue article p").first().textContent();
    assert.match(
      kickoff,
      /^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec) \d{4},? \d{2}:\d{2} UTC(?:[+-]\d{1,2}(?::\d{2})?)?$/,
    );
    assert.equal(await p.getByRole("navigation", { name: "Pagination" }).count(), 0);
    if (compact) {
      const matchesLink = primary.getByRole("link", { name: "Matches" });
      assert.equal(await matchesLink.isVisible(), false);
      await menu.focus();
      await p.keyboard.press("Enter");
      await p.keyboard.press("Tab");
      assert.equal(
        await matchesLink.evaluate((el) => el === document.activeElement),
        true,
      );
      await p.keyboard.press("Escape");
      assert.equal(await menu.getAttribute("aria-expanded"), "false");
      assert.equal(await menu.evaluate((el) => el === document.activeElement), true);
    }
    await followNavigation("Resale");
    await p.waitForURL(root + "resale");
    await checkNavigation(null, "Resale");
    await primary.getByRole("link", { name: "FootPass" }).click();
    await p.waitForURL(root);
    // A failed attempt and a reload must keep the same history entry.
    const orders = root + "orders?page=2#past";
    await p.goto(orders);
    const pendingLogin = p.waitForRequest((req) => req.url().endsWith("/api/auth/login"));
    await p.waitForURL(root + "login");
    await checkNavigation(null, "Sign in");
    await p.getByRole("button", { name: "Forgot password?" }).click();
    await p.getByLabel("Email", { exact: true }).fill("test@example.com");
    await p.getByRole("button", { name: "Send reset code" }).click();
    await p.getByLabel("Reset code", { exact: true }).fill("a".repeat(32));
    await p.locator('input[name="password"]').fill("Updated123!");
    await p.getByRole("button", { name: "Update password" }).click();
    await p.getByRole("button", { name: "Continue" }).waitFor();
    await login("rejected@example.com");
    await pendingLogin;
    const busyLogin = p.getByRole("button", { name: "Please wait…" });
    await busyLogin.waitFor();
    assert.equal(await busyLogin.isDisabled(), true);
    assert.equal(await busyLogin.getAttribute("aria-busy"), "true");
    await busyLogin.evaluate((button) => button.click());
    await p.getByLabel("Password", { exact: true }).press("Enter");
    loginGate.resolve();
    await p.getByRole("alert").getByText("Invalid credentials").waitFor();
    assert.equal(rejectedLogins, 1);
    assert.equal(await p.getByRole("button", { name: "Continue" }).isEnabled(), true);
    assert.equal(p.url(), root + "login");
    await p.reload();
    await login();
    await signOut.waitFor();
    assert.equal(p.url(), orders);
    await p.getByRole("heading", { name: "My orders" }).waitFor();
    await checkNavigation("SUPPORTER", "Orders");
    await p.getByRole("status").filter({ hasText: "You have no orders yet." }).waitFor();
    await chooseFilter(p.getByRole("combobox", { name: "Status", exact: true }), "PAID");
    assert.equal(
      await p.locator('option[value="NOT_ATTEMPTED"]').textContent(),
      "Not attempted",
    );
    const filteredOrders = p.waitForRequest(
      (req) =>
        req.url().includes("/api/orders?") &&
        req.url().includes("paymentStatus=ACCEPTED"),
    );
    await chooseFilter(
      p.getByRole("combobox", { name: "Payment", exact: true }),
      "ACCEPTED",
    );
    const orderQuery = new URL((await filteredOrders).url()).searchParams;
    assert.equal(orderQuery.get("page"), "0");
    assert.equal(orderQuery.get("status"), "PAID");
    await p.getByText("No orders match these filters.").waitFor();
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
      if (expected === "admin") await checkNavigation("ADMIN", "Management");
      if (expected.startsWith("kpi")) await checkNavigation("MANAGEMENT", "KPI");
      if (expected === "admin" || expected.startsWith("kpi") || path === "admin") {
        const viewed = p.waitForResponse(
          (r) => r.url().endsWith("/api/resale/viewer/8") && r.ok(),
        );
        await p.goto(root + "resale/8");
        await viewed;
        await signOut.waitFor();
        const panel = p.locator("article").filter({ hasText: "Ticket price" });
        await panel.waitFor();
        const ticketsLink = panel.getByRole("link", { name: "My tickets", exact: true });
        assert.equal(await ticketsLink.count(), path === "admin" ? 1 : 0);
      }
      await signOut.click();
      await primary.getByRole("link", { name: "Sign in", exact: true }).waitFor();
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

    failTeamOptions = true;
    await p.goto(root + "matches?teamId=2");
    const teamProblem = p
      .getByRole("alert")
      .filter({ hasText: "Could not load team options." });
    await teamProblem.waitFor();
    const teamField = p.getByRole("combobox", { name: "Team" });
    assert.equal(await teamField.isDisabled(), true);
    await p.getByLabel("From", { exact: true }).fill("2026-01-01");
    await p.getByRole("button", { name: "Filter", exact: true }).click();
    await p.waitForURL(root + "matches?teamId=2&from=2026-01-01");
    failTeamOptions = false;
    await teamProblem.getByRole("button", { name: "Try again" }).click();
    await teamField.and(p.locator(":enabled")).waitFor();
    assert.equal(await p.getByLabel("From", { exact: true }).inputValue(), "2026-01-01");
    await p.goto(root + "matches?from=2026-12-31&to=2026-01-01");
    await p.getByText("The end date must be on or after the start date.").waitFor();
    const filterButton = p.getByRole("button", { name: "Filter", exact: true });
    const endDate = p.getByLabel("To", { exact: true });
    const controlHeight = width <= 800 ? 44 : 38;
    for (const control of [
      endDate,
      filterButton,
      p.getByRole("combobox", { name: "Team" }),
    ]) {
      assert.equal((await control.boundingBox()).height, controlHeight);
    }
    assert.equal(
      await endDate.evaluate((el) => getComputedStyle(el).fontSize),
      width <= 800 ? "16px" : "14px",
    );
    await endDate.fill("");
    await filterButton.click();
    await p.waitForURL(root + "matches?from=2026-12-31");
    await p.goBack();
    await p.getByText("The end date must be on or after the start date.").waitFor();
    assert.equal(await endDate.inputValue(), "2026-01-01");
    await p.goto(root + "resale?minPrice=30&maxPrice=20");
    await p.getByText("Minimum price must not exceed maximum price.").waitFor();
    const minimum = p.getByLabel("Minimum price (DH)", { exact: true });
    await p.getByLabel("Maximum price (DH)", { exact: true }).waitFor();
    await p
      .locator('select[name="matchId"] option[value="1"]')
      .waitFor({ state: "attached" });
    await chooseFilter(p.getByRole("combobox", { name: "Match", exact: true }), "1");
    await minimum.fill("0");
    const resaleQuery = p.waitForRequest(
      (req) => req.url().includes("/api/resale?") && req.url().includes("matchId=1"),
    );
    await minimum.press("Enter");
    await p.waitForURL(root + "resale?matchId=1&minPrice=0&maxPrice=20");
    assert.equal(new URL((await resaleQuery).url()).searchParams.get("minPrice"), "0");
    assert.equal(await minimum.inputValue(), "0");
    const matchUrl = root + "matches/1?zone=2#seats";
    sandbox = false;
    await p.goto(matchUrl);
    await p.getByText(/Checkout is unavailable/).waitFor();
    await p.getByTestId("selection-summary").waitFor();
    assert.equal(await p.getByText("Add to cart").count(), 0);
    sandbox = true;
    await p.getByRole("button", { name: "Check again" }).click();
    await p.getByText("Add to cart").waitFor();
    soldOut = true;
    await p.reload();
    await p.getByText(/No seats available. Check official resale/).waitFor();
    assert.equal(await p.getByText("Add to cart").count(), 0);
    soldOut = false;
    match.salesPaused = true;
    await p.reload();
    await p.getByText(/Ticket sales are paused/).waitFor();
    assert.equal(await p.getByText("Add to cart").count(), 0);
    assert.equal(
      await p.getByRole("button", { name: /Row A, seat 1/ }).isDisabled(),
      true,
    );
    match.salesPaused = false;
    pagedSeats = true;
    await p.reload();
    await p.getByRole("button", { name: "Find 2 together" }).click();
    await p
      .getByTestId("selection-summary")
      .getByText("2 seats", { exact: true })
      .waitFor();
    zonesRemoved = true;
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.getByText("This zone is no longer available. Select another zone.").waitFor();
    await p.getByTestId("selection-summary").getByText("0 seats").waitFor();
    assert.equal(await p.getByText("Add to cart").count(), 0);
    zonesRemoved = false;
    await p.reload();
    await p.getByRole("button", { name: /Row A, seat 1/ }).click();
    await checkNavigation(null, "Matches");
    const zone = p.getByRole("button", { name: /North.*DH/, pressed: true });
    assert.equal(await zone.isVisible(), true);
    const pager = p.getByRole("navigation", { name: "Pagination" });
    const nextPage = pager.getByRole("button", { name: "Next" });
    const previousPage = pager.getByRole("button", { name: "Previous" });
    assert.equal(await previousPage.isDisabled(), true);
    await p.getByRole("button", { name: /South.*DH/ }).click();
    await dialogButton(/Change zone/, "Cancel").click();
    await p
      .getByTestId("selection-summary")
      .getByText("1 seat", { exact: true })
      .waitFor();
    await p.locator("dialog[open]").waitFor({ state: "detached" });
    await nextPage.focus();
    await p.keyboard.press("Shift+Tab");
    await p.keyboard.press("Tab");
    assert.equal(await nextPage.evaluate((el) => el.matches(":focus-visible")), true);
    await p.keyboard.press("Enter");
    await p.getByRole("button", { name: /Row A, seat 2/ }).click();
    assert.equal(await nextPage.isDisabled(), true);
    assert.equal(await previousPage.isEnabled(), true);
    await pager.getByText("Page 2 / 2").waitFor();
    console.log(
      "PASS: busy and retry, filter submission and history, zone state and keyboard pagination.",
    );
    await p.getByTestId("selection-summary").getByText("2 seats").waitFor();
    await p.getByRole("button", { name: "Add to cart" }).click();
    await p.waitForURL(root + "cart");
    await p.reload();
    await p.getByRole("link", { name: "Review seats" }).click();
    await p.getByTestId("selection-summary").getByText("2 seats").waitFor();
    await p.reload();
    await p.getByTestId("selection-summary").getByText("2 seats").waitFor();
    assert.match(await p.getByTestId("selection-summary").textContent(), /200\.00\s*DH/);
    assert.equal(
      await p.getByRole("button", { name: /Row A, seat 2/ }).getAttribute("aria-pressed"),
      "true",
    );
    await p.getByRole("button", { name: "Add to cart" }).click();
    await p.waitForURL(root + "cart");
    assert.equal(locks, 0);
    await p.getByRole("button", { name: "Pay", exact: true }).click();
    const authModal = p.getByRole("dialog", { name: "Sign in to pay" });
    await authModal.waitFor();
    assert.equal(p.url(), root + "cart");
    await authModal.getByRole("button", { name: "Create an account" }).click();
    await p.getByLabel("First name").waitFor();
    await p.getByRole("button", { name: "Already have an account?" }).click();
    await authModal.getByLabel("Email", { exact: true }).fill("test@example.com");
    await authModal.getByLabel("Password", { exact: true }).fill("Example123!");
    locks = 2; // Use the successful lock fixture before the signed-in conflict scenarios.
    await authModal.getByRole("button", { name: "Continue" }).click();
    await p.getByText("Sandbox payment", { exact: true }).waitFor();
    assert.equal(p.url(), root + "cart");
    assert.equal(locks, 3);
    assert.equal(payments, 0);
    assert.ok(interruptedKey);
    await p.getByText("Time left to pay", { exact: false }).waitFor();
    pagedSeats = false;
    assert.equal(checks, 1, "Guest checkout confirms the order deadline exactly once");
    checks = 0;
    locks = 0;
    order = null;
    logoutGate = Promise.withResolvers();
    const revoking = p.waitForRequest((req) => req.url().endsWith("/api/auth/logout"));
    await signOut.click();
    await revoking;
    assert.equal(
      await p.evaluate(() => sessionStorage.getItem("footpass.session.v2")),
      null,
    );
    await p.evaluate(() => sessionStorage.removeItem("footpass.booking.11"));
    console.log(
      "PASS: login retry, history, role restrictions, safe redirects and fresh seats.",
    );

    await p.goto(root + "orders");
    await p.waitForURL(root + "login");
    logoutGate.resolve();
    logoutGate = null;
    await p.getByRole("link", { name: "Create an account" }).click();
    await p.getByLabel("First name").waitFor();
    const phone = p.getByLabel("Phone (optional)");
    const submit = p.getByRole("button", { name: "Continue" });
    async function fillRegistration() {
      await p.getByLabel("First name").fill("Test");
      await p.getByLabel("Last name").fill("Supporter");
      await p.getByLabel("Email", { exact: true }).fill("new@example.com");
      await p.getByLabel("Password", { exact: true }).fill("Example123!");
    }
    // When several fields are invalid, focus must follow the form's reading order.
    await phone.fill("+");
    await submit.click();
    assert.equal(
      await p.getByLabel("First name").evaluate((el) => el === document.activeElement),
      true,
    );
    await fillRegistration();
    await phone.fill("+1");
    await p.getByLabel("Password", { exact: true }).press("Enter");
    assert.equal(await phone.evaluate((el) => el === document.activeElement), true);
    assert.equal(registrations.length, 0);
    for (const value of [
      "+212612345678",
      "+212712345678",
      "+212522123456",
      "+33612345678",
      "+14155552671",
      "+12",
      "+123456789012345",
      "",
    ]) {
      await phone.fill(value);
      assert.equal(await phone.evaluate((el) => el.checkValidity()), true, value);
    }
    for (const value of [
      "+",
      "+1",
      "+1234567890123456",
      "+012345678",
      "0612345678",
      "00212612345678",
      "\\12345678",
      "++212612345678",
      "+212 612345678",
      "+33-612345678",
      "+12a",
      " ",
      " +12",
      "+12 ",
    ]) {
      await phone.fill(value);
      await submit.click();
      assert.equal(
        await phone.evaluate((el) => el.validity.patternMismatch),
        true,
        value,
      );
      assert.equal(
        await phone.evaluate((el) => el.validationMessage),
        "Enter + followed by 2 to 15 digits, starting with a nonzero digit. Example: +212612345678.",
      );
      assert.equal(await phone.inputValue(), value);
      assert.equal(await phone.evaluate((el) => el === document.activeElement), true);
    }
    assert.equal(registrations.length, 0);
    assert.equal(
      await phone.evaluate((el) => getComputedStyle(el).borderColor),
      "rgb(185, 28, 28)",
    );
    assert.equal((await phone.boundingBox()).height, 44);
    assert.equal((await submit.boundingBox()).height, 44);
    // Correct the invalid entry, then repeat registration without a phone.
    for (const value of ["+212612345678", ""]) {
      if (!value) {
        await p.getByRole("link", { name: "Create an account" }).click();
        await fillRegistration();
      }
      await phone.fill(value);
      assert.equal(await phone.evaluate((el) => el.validationMessage), "");
      assert.notEqual(
        await phone.evaluate((el) => getComputedStyle(el).borderColor),
        "rgb(185, 28, 28)",
      );
      await submit.click();
      await p.waitForURL(root + (value ? "orders" : "matches"));
      const body = registrations.at(-1);
      if (value) assert.equal(body.phone, value);
      else assert.equal(Object.hasOwn(body, "phone"), false);
      await p.getByRole("button", { name: "Sign out" }).click();
      await p.getByRole("link", { name: "Sign in" }).click();
    }
    assert.equal(registrations.length, 2);
    console.log(
      "PASS: registration phone formats, errors, correction and optional payload.",
    );
    await p.goto(root + "missing-page");
    await p.getByRole("heading", { name: "Page not found" }).waitFor();
    await p.getByText("404", { exact: true }).waitFor();
    assert.equal(await p.locator("nav,footer").count(), 0);
    await p.getByRole("link", { name: "Browse matches" }).click();
    await p.waitForURL(root + "matches");
    await p.goto(root);
    await catalogueMatch.waitFor();
    const layout = await p.evaluate(() => {
      const header = getComputedStyle(document.querySelector("header"));
      const cards = document.querySelector('[data-testid="information-strip"]');
      return {
        lang: document.documentElement.lang,
        background: getComputedStyle(document.querySelector(".fp-canvas"))
          .backgroundColor,
        wash: getComputedStyle(
          document.querySelector(".fp-canvas"),
        ).backgroundImage.includes("linear-gradient"),
        hero: header.backgroundImage.includes("linear-gradient"),
        columns: getComputedStyle(cards).gridTemplateColumns.split(" ").length,
        nav: getComputedStyle(document.querySelector("nav")).position,
      };
    });
    assert.deepEqual(layout, {
      lang: "en",
      background: "rgb(255, 255, 255)",
      wash: true,
      hero: true,
      columns: width <= 800 ? 2 : 4,
      nav: "static",
    });
    await p.getByRole("link", { name: "Sign in" }).click();
    await p.getByLabel("Email", { exact: true }).fill("test@example.com");
    await p.getByLabel("Password", { exact: true }).fill("Example123!");
    await p.getByRole("button", { name: "Continue" }).click();
    await p.waitForURL(root + "matches");
    await followNavigation("Profile");
    await p.getByLabel("First name").fill("Alex");
    const newPassword = p.locator('input[name="password"]');
    const currentPassword = p.locator('input[name="currentPassword"]');
    assert.equal(await currentPassword.count(), 0);
    await newPassword.fill("Example123!");
    await currentPassword.waitFor();
    assert.equal(await currentPassword.evaluate((el) => el.validity.valueMissing), true);
    await newPassword.fill("");
    await currentPassword.waitFor({ state: "detached" });
    const profilePhone = p.getByLabel("Phone", { exact: true });
    await profilePhone.fill("0612345678");
    assert.equal(await profilePhone.evaluate((el) => el.validity.patternMismatch), true);
    await profilePhone.fill("");
    const saveProfile = p.getByRole("button", { name: "Save" });
    const profileSuccess = p.getByText("Profile updated.");
    profileGate = Promise.withResolvers();
    await saveProfile.click();
    await p.getByText("Saving profile…").waitFor();
    assert.equal(await saveProfile.isDisabled(), true);
    assert.equal(await profileSuccess.count(), 0);
    profileGate.resolve();
    await profileSuccess.waitFor();
    failProfile = true;
    await saveProfile.click();
    await p.getByRole("alert").filter({ hasText: "Check your connection" }).waitFor();
    assert.equal(await profileSuccess.count(), 0);
    assert.equal(await saveProfile.isEnabled(), true);
    failProfile = false;
    await p.goto(root + "resale/8");
    const hold = p.getByRole("button", { name: "Reserve for 10 minutes" });
    const approve = p.getByRole("button", { name: "Simulate approved payment" });
    const decline = p.getByRole("button", { name: "Simulate declined payment" });
    const refreshListing = () =>
      p.evaluate(() => window.dispatchEvent(new Event("focus")));
    const clickTwice = (button) =>
      button.evaluate((el) => {
        el.click();
        el.click();
      });
    await hold.waitFor();
    // Leave an ACTIVE read pending while the reservation commits.
    holdRead = true;
    const pendingRead = p.waitForRequest((r) => r.url().endsWith("/api/resale/viewer/8"));
    await refreshListing();
    await pendingRead;
    await clickTwice(hold);
    await approve.waitFor();
    releaseRead();
    assert.equal(reserveCount, 1);
    const reservedNotice = p.getByText("Resale ticket reserved.", { exact: true });
    await reservedNotice.waitFor();
    await clickTwice(decline);
    await reservedNotice.waitFor({ state: "hidden", timeout: 1500 });
    const declined = p.getByText("Payment declined. Check your reservation.");
    await declined.waitFor();
    assert.deepEqual(resalePayments, [false]);

    buyerListing.buyerId = 13;
    await refreshListing();
    await approve.waitFor({ state: "hidden" });
    assert.equal(await declined.count(), 0);
    await p.getByRole("article").getByText("Reserved", { exact: true }).waitFor();
    assert.equal(await p.getByText("Time left", { exact: false }).count(), 0);
    buyerListing.buyerId = 11;
    buyerListing.reservedUntil = future(-1);
    buyerListing.price = 85;
    await refreshListing();
    await p
      .getByRole("article")
      .getByText(/85\.00/)
      .waitFor();
    assert.equal(await approve.count(), 0);
    assert.equal(await hold.count(), 0);
    Object.assign(buyerListing, { status: "ACTIVE", buyerId: null, reservedUntil: null });
    await refreshListing();
    await hold.click();
    await approve.waitFor();
    assert.equal(await declined.count(), 0);
    await reservedNotice.waitFor();
    await clickTwice(approve);
    await reservedNotice.waitFor({ state: "hidden", timeout: 1500 });
    await p.getByRole("button", { name: "Try again" }).waitFor();
    await p.getByText(/Outcome unknown/).waitFor();
    assert.equal(await approve.count(), 0);
    const purchased = p.getByText("Purchase confirmed. Check your tickets.");
    assert.equal(await purchased.count(), 0);
    failListingRead = false;
    await p.getByRole("button", { name: "Try again" }).click();
    await purchased.waitFor();
    await p.getByRole("article").getByText("Sold", { exact: true }).waitFor();
    await p.reload();
    await purchased.waitFor();
    await p.goto(root + "orders");
    await p.getByRole("button", { name: "Resale purchases" }).click();
    await p.getByRole("article").getByText("Paid", { exact: true }).waitFor();
    assert.equal(await p.getByText("Resume purchase").count(), 0);
    await p.goto(root + "resale/8");
    await purchased.waitFor();
    assert.deepEqual(resalePayments, [false, true]);
    assert.equal(reserveCount, 2);
    console.log(
      "PASS: resale refresh race, buyer change, expiry, decline, lost response and sale.",
    );
    const previousUrl = p.url();
    await p.goto(root + "admin");
    await p.getByRole("heading", { name: "Access denied" }).waitFor();
    await p.getByText("403", { exact: true }).waitFor();
    assert.equal(await p.locator("nav,footer").count(), 0);
    await p.waitForURL(previousUrl, { timeout: 6500 });
    await p.goto(root + "login");
    await p.waitForURL(root + "matches");
    await catalogueMatch.click();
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
        document.querySelector('[data-testid="booking-workspace"]'),
      ).gridTemplateColumns.split(" ").length,
    }));
    assert.deepEqual(seatStyle, {
      color: "rgb(17, 18, 20)",
      columns: width <= 800 ? 1 : width <= 1050 ? 2 : 3,
    });
    await reserve.click();
    await p.getByText(/Reservation declined/).waitFor();
    await p.getByText(/Some seats are no longer available/).waitFor();
    assert.equal(await seat1.getAttribute("aria-pressed"), "true");
    assert.equal(await seat2.isDisabled(), true);
    assert.equal(await summary.locator("strong").textContent(), "1 seat");
    assert.match(await summary.locator("span").textContent(), /100\.00\s*DH/);
    sold = false;
    await seat2.click();
    await seat2.press("ArrowLeft");
    assert.equal(await seat1.evaluate((seat) => document.activeElement === seat), true);
    assert.match(await seat1.getAttribute("aria-label"), /Selected.*DH/);
    await reserve.click();
    await p.getByText(/Reservation unconfirmed/).waitFor();
    assert.equal(await p.getByText("Seats reserved for 10 minutes.").count(), 0);
    assert.equal(
      await p.getByText("Seats reserved. Check the deadline in your cart.").count(),
      0,
    );
    await p.getByText(/Select up to 2 per request/).waitFor();
    await summary.getByText("2 seats").waitFor();
    assert.match(await summary.locator("span").textContent(), /200\.00\s*DH/);
    assert.equal(locks, 2);
    await reserve.click();
    await p.getByRole("heading", { name: "My cart" }).waitFor();
    assert.equal(locks, 3);
    assert.match(
      await p.getByRole("heading", { name: /Total/ }).textContent(),
      /200\.00\s*DH/,
    );
    await p.reload();
    await p.getByText("Seat hold remaining", { exact: false }).waitFor();
    // Simulate a fresh tab with the same signed-in account but no cart snapshot.
    const previous = await p.evaluate(() => {
      const key = "footpass.booking.11";
      const saved = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      return saved;
    });
    assert.equal(previous.matchId, 1);
    let holdReads = 0;
    await p.route("**/api/orders/holds", async (route) => {
      assert.ok(route.request().headers().authorization);
      holdReads++;
      await route.fulfill({
        json: {
          data: [
            {
              matchId: previous.matchId,
              lockExpiresAt: previous.expiresAt,
              seats: previous.seats,
            },
          ],
        },
      });
    });
    await p.reload();
    await p.getByRole("button", { name: "Find seats held in another tab" }).click();
    await p.getByRole("button", { name: /Restore to cart for 200/ }).click();
    await p.getByText("Seat hold remaining", { exact: false }).waitFor();
    assert.equal(holdReads, 2);
    assert.equal(locks, 3);
    await p.getByRole("button", { name: "Create order" }).click();
    const accept = p.getByRole("button", { name: "Simulate approved payment" });
    const verify = p.getByRole("button", { name: "Check order status" });
    await accept.waitFor();
    assert.equal(checks, 1, "Missing orderedAt requires a detail read before payment");
    const checksBeforePayment = checks;
    await accept.click();
    await verify.waitFor();
    assert.equal(await p.getByText("Payment approved! Tickets issued.").count(), 0);
    assert.equal(await accept.isDisabled(), true);
    await p.reload();
    await verify.waitFor();
    assert.equal(await accept.isDisabled(), true);
    offline = false;
    await verify.click();
    await p.getByText("Order pending. You can try again before it expires.").waitFor();
    assert.equal(payments, 1);
    assert.equal(checks - checksBeforePayment, 3);
    await p.getByRole("button", { name: "Simulate declined payment" }).click();
    await p
      .getByText("Payment declined. You can try again before the order expires.")
      .waitFor();
    await p.getByRole("alert").filter({ hasText: "Payment declined" }).waitFor();
    await p.getByRole("button", { name: "Simulate approved payment" }).click();
    await p.getByText("Payment confirmed. Your tickets are ready.").waitFor();
    await p.getByRole("heading", { name: "Payment confirmed" }).waitFor();
    assert.equal(await p.getByText("No active reservation.").count(), 0);
    ticketGate = Promise.withResolvers();
    await p.getByRole("link", { name: "My tickets", exact: true }).click();
    await p.getByText("Loading tickets…").waitFor();
    assert.equal(await p.getByText("You have no tickets yet.").count(), 0);
    ticketGate.resolve();
    assert.equal(payments, 3);
    await p.locator('article [data-slot="ticket-qr"] svg').first().waitFor();
    failTickets = true;
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.getByText(/Showing older results/).waitFor();
    assert.equal(await p.locator('article [data-slot="ticket-qr"] svg').count(), 0);
    assert.equal(await p.getByRole("button", { name: "Resell" }).count(), 0);
    assert.equal(await p.getByRole("link", { name: "Ticket details" }).count(), 2);
    const retryTickets = p.getByRole("button", { name: "Try again" });
    ticketGate = Promise.withResolvers();
    await retryTickets.click();
    await p.getByText(/Refreshing tickets/).waitFor();
    assert.equal(await retryTickets.count(), 0);
    assert.equal(await p.getByRole("link", { name: "Ticket details" }).count(), 2);
    assert.equal(await p.locator('article [data-slot="ticket-qr"] svg').count(), 0);
    assert.equal(await p.getByRole("button", { name: "Resell" }).count(), 0);
    ticketGate.resolve();
    await retryTickets.waitFor();
    assert.equal(await p.getByRole("link", { name: "Ticket details" }).count(), 2);
    failTickets = false;
    await retryTickets.click();
    await p.locator('article [data-slot="ticket-qr"] svg').first().waitFor();
    failTickets = "forbidden";
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.getByRole("alert").filter({ hasText: "Access denied." }).waitFor();
    assert.equal(await p.getByRole("article").count(), 0);
    assert.equal(await retryTickets.count(), 0);
    failTickets = false;
    const ticketFilter = p.getByRole("combobox", { name: "Status" });
    ticketGate = Promise.withResolvers();
    const pendingTickets = p.waitForRequest(
      (req) =>
        req.url().includes("/api/tickets/me?") && req.url().includes("status=VALID"),
    );
    await chooseFilter(ticketFilter, "VALID");
    const oldRequest = await pendingTickets;
    const cancelled = p.waitForEvent(
      "requestfailed",
      (request) => request === oldRequest,
    );
    await p.getByText("Loading tickets…").waitFor();
    assert.equal(await p.getByRole("article").count(), 0);
    const oldTickets = ticketGate;
    ticketGate = null;
    await chooseFilter(ticketFilter, "USED");
    await p.getByText("No tickets match this status.").waitFor();
    oldTickets.resolve();
    await cancelled;
    assert.equal(await p.getByRole("article").count(), 0);
    await chooseFilter(ticketFilter, "");
    await p.locator('article [data-slot="ticket-qr"] svg').first().waitFor();
    assert.equal(await p.getByRole("alert").count(), 0);
    console.log(
      "PASS: loading, filtered empty results, read-only retries, recovery and confirmed profile changes.",
    );
    await p.getByRole("link", { name: "Ticket details" }).first().click();
    await p.waitForURL(root + "tickets/21");
    await p.locator('article [data-slot="ticket-qr"] svg').waitFor();
    await checkNavigation("SUPPORTER", "Tickets");
    const download = p.waitForEvent("download");
    await p.getByRole("button", { name: "Download PNG" }).click();
    const pass = await download;
    assert.equal(pass.suggestedFilename(), "FootPass-21.png");
    assert.equal(await pass.failure(), null);
    const ticketPng = require("node:fs").readFileSync(await pass.path());
    assert.deepEqual(
      [ticketPng.readUInt32BE(16), ticketPng.readUInt32BE(20)],
      [2160, 960],
    );
    tickets[0].pricePaid = 85;
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p
      .getByRole("article")
      .getByText(/85\.00\s*DH/)
      .waitFor();
    tickets[0].status = "USED";
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.getByText(/QR code is unavailable/).waitFor();
    assert.equal(await p.getByRole("button", { name: "Download PNG" }).count(), 0);
    tickets[0].status = "VALID";
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.locator('article [data-slot="ticket-qr"] svg').waitFor();
    const resell = p.getByRole("button", { name: "Resell" });
    const price = p.getByLabel("Price (DH)");
    await resell.click();
    await price.waitFor();
    await p.waitForURL(root + "tickets?resell=21");
    assert.equal(await price.getAttribute("max"), "85");
    await p.getByText("Ticket #21 · North · Row A · Seat 1").waitFor();
    await p.goBack();
    await p.waitForURL(root + "tickets/21");
    await p.goForward();
    await price.waitFor();
    await price.fill("85");
    const offPageTicket = p.waitForResponse((r) => r.url().endsWith("/api/tickets/21"));
    await chooseFilter(p.getByLabel("Status"), "USED");
    await offPageTicket;
    await p.getByText("Ticket #21 · North · Row A · Seat 1").waitFor();
    assert.equal(await price.inputValue(), "85");
    await chooseFilter(p.getByLabel("Status"), "");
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
    await followNavigation("Tickets");
    await resell.first().click();
    await price.fill("75");
    await resell.nth(1).click();
    await p.getByText("Ticket #22 · North · Row A · Seat 2").waitFor();
    assert.equal(await price.inputValue(), "100");
    await p.reload();
    await p.getByText("Ticket #22 · North · Row A · Seat 2").waitFor();
    await price.fill("80");
    const refreshed = p.waitForResponse((r) => r.url().includes("/api/tickets/me?"));
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await refreshed;
    assert.equal(await price.inputValue(), "80");
    assert.equal(resaleRequests.length, 0);
    await p.getByLabel("Price (DH)").fill("101");
    assert.equal(
      await p.getByRole("button", { name: "Publish", exact: true }).isDisabled(),
      true,
    );
    await p.getByLabel("Price (DH)").fill("90");
    await p.getByRole("button", { name: "Publish", exact: true }).click();
    await p.getByText("The QR code is unavailable for this ticket status.").waitFor();
    assert.deepEqual(resaleRequests, [{ ticketId: 22, price: 90 }]);
    await p.goto(root + "orders");
    await p.getByRole("article").getByText("Paid", { exact: true }).waitFor();
    assert.equal(await p.getByRole("button", { name: "Resume order" }).count(), 0);
    await p.getByText("Order #7", { exact: true }).waitFor();
    await p.goto(root + "tickets?resell=22");
    await p.getByRole("alert").waitFor();
    assert.equal(await price.count(), 0);
    assert.equal(await resell.count(), 1);
    await p.getByRole("link", { name: "My listings", exact: true }).click();
    await p.waitForURL(root + "my-listings");
    await followNavigation("Resale");
    await p.getByRole("link", { name: "View listing" }).click();
    await p.waitForURL(root + "resale/9");
    await p.getByRole("article").getByText("Active").waitFor();
    await signOut.click();
    await p.getByRole("article").getByRole("link", { name: "Sign in" }).click();
    const freshListing = p.waitForResponse(
      (r) => r.url().endsWith("/api/resale/viewer/9") && r.ok(),
    );
    await login();
    await p.waitForURL(root + "resale/9");
    await freshListing;
    await p.getByRole("article").getByText("Active").waitFor();
    await followNavigation("Listings");
    const withdraw = p.getByRole("button", { name: "Withdraw listing" });
    await clickTwice(withdraw);
    await p.getByRole("alert").waitFor();
    assert.equal(withdrawals, 1);
    await withdraw.click();
    await p.getByRole("article").getByText("Withdrawn", { exact: true }).waitFor();
    assert.equal(withdrawals, 2);
    assert.equal(await p.getByRole("alert").count(), 0);
    force401 = true;
    await followNavigation("Orders");
    await p.getByRole("article").getByText("Paid", { exact: true }).waitFor();
    await p
      .getByRole("article")
      .getByText(/200\.00\s*DH/)
      .waitFor();
    assert.equal(refreshes, 1);
    // The original order still exists after one ticket has changed owners.
    const transferred = tickets.pop();
    await p.getByRole("button", { name: "Cancel", exact: true }).click();
    await dialogButton(/Cancel order #/, "Cancel order").click();
    await p.getByText(/Cancellation requires every ticket/).waitFor();
    tickets.push(transferred);
    await p.getByRole("button", { name: "Sign out" }).click();
    await p.getByRole("link", { name: "Sign in" }).click();
    await p.getByLabel("Email", { exact: true }).fill("admin@example.com");
    await p.getByLabel("Password", { exact: true }).fill("Example123!");
    await p.getByRole("button", { name: "Continue" }).click();
    await p.waitForURL(root + "admin");
    // The URL changes before the dashboard mounts and records the return page.
    await p.locator("article").filter({ hasText: "Stade Louis II" }).waitFor();
    await p.goto(root + "cart");
    await p.getByRole("heading", { name: "Access denied" }).waitFor();
    await p.getByRole("button", { name: "Go back now" }).click();
    await p.waitForURL(root + "admin");
    const monaco = p.locator("article").filter({ hasText: "Stade Louis II" });
    await monaco.waitFor();
    const stripes = monaco.locator('svg[viewBox="0 0 24 16"] rect');
    assert.deepEqual(
      await stripes.evaluateAll((nodes) =>
        nodes.map((node) => [node.getAttribute("fill"), node.getAttribute("y")]),
      ),
      [
        ["#ce1126", "0"],
        ["#ffffff", "8"],
      ],
    );
    const stadiumSearch = p.getByPlaceholder(/Filter list/);
    const stadiumRequest = p.waitForRequest((request) => {
      const url = new URL(request.url());
      return (
        url.pathname === "/api/stadiums" &&
        url.searchParams.get("search") === "Fontvieille"
      );
    });
    await stadiumSearch.fill("Fontvieille");
    const query = new URL((await stadiumRequest).url()).searchParams;
    assert.equal(query.get("page"), "0");
    assert.equal(query.get("size"), "10");
    await monaco.waitFor();
    assert.equal(await p.getByText("City Stadium", { exact: true }).count(), 0);
    await stadiumSearch.clear();
    await p.getByText("City Stadium", { exact: true }).first().waitFor();
    const editVenue = p.getByRole("button", { name: "Edit", exact: true }).first();
    await editVenue.click();
    const city = p.getByLabel("City", { exact: true });
    await city.fill("Local edit");
    venues[0].city = "Updated city";
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.getByText(/This record changed/).waitFor();
    assert.equal(await p.getByRole("button", { name: "Save" }).isDisabled(), true);
    await editVenue.click();
    assert.equal(await city.inputValue(), "Updated city");
    venues[0].city = "Rabat";
    await p.getByRole("button", { name: "Matches and pricing" }).click();
    await p.getByRole("button", { name: "Sync football data" }).click();
    await p.getByText(/Sync incomplete for PL/).waitFor();
    assert.equal(await p.getByText(/Sync complete./).count(), 0);
    const searchMatches = p.getByPlaceholder(/Team or stadium/);
    const filtered = p.waitForRequest((request) => {
      const url = new URL(request.url());
      return (
        url.pathname === "/api/matches" &&
        url.searchParams.get("search") === "City" &&
        url.searchParams.get("size") === "10"
      );
    });
    await searchMatches.fill("City");
    await filtered;
    await searchMatches.clear();
    const setPrices = p.getByRole("button", { name: "Set prices" });
    await setPrices.click();
    const pricing = p.getByRole("dialog", { name: /Set prices for/ });
    await pricing.waitFor();
    await p.keyboard.press("Escape");
    await pricing.waitFor({ state: "hidden" });
    await setPrices.click();
    await p.getByLabel("Ticket limit per user").waitFor();
    const panel = pricing.getByRole("document");
    const dimensions = await panel.evaluate((element) => ({
      panel: element.offsetWidth,
      overflow: element.scrollWidth - element.clientWidth,
    }));
    assert.ok(dimensions.panel <= width - 32 && dimensions.overflow <= 1);
    if (width >= 800) assert.ok(dimensions.panel > 512);
    const publish = p.getByRole("button", { name: "Publish and generate seats" });
    const refreshMatch = pricing.getByRole("button", { name: "Refresh", exact: true });
    assert.equal(
      await p.locator('article option[value="IN_PLAY"]').textContent(),
      "In play",
    );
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
    assert.equal(await eastPrice.inputValue(), "60");
    await pricing.getByText(/Standard .* Automatic/).waitFor();
    await eastPrice.fill("85");
    await pricing.getByRole("button", { name: "Save match prices" }).click();
    await pricing
      .getByLabel("Notifications")
      .getByText(/Match prices saved/)
      .waitFor();
    await pricing.getByText(/Standard .* Manual/).waitFor();
    assert.equal(await eastPrice.inputValue(), "85");
    await pricing.getByRole("button", { name: /Restore automatic/ }).click();
    assert.equal(await eastPrice.inputValue(), "60");
    await eastPrice.fill("");
    assert.equal(await eastPrice.inputValue(), "");
    await publish.click();
    await p.getByText(/Enter a price/).waitFor();
    await p.getByText(/Enter a price/).waitFor({ state: "hidden", timeout: 4500 });
    assert.equal(await eastPrice.inputValue(), "");
    await eastPrice.fill("75.50");
    assert.equal(await p.getByLabel("Ticket limit per user").inputValue(), "");
    await p.getByLabel("Ticket limit per user").fill("4");
    draftMatch.stadiumCity = "Rabat";
    await publish.click();
    await p.getByText(/assigned stadium has changed/).waitFor();
    draftMatch.stadiumCity = "Tangier";
    eastZones = [east, { ...east, id: 32, name: "West" }];
    await publish.click();
    await p.getByText(/zone list has changed/).waitFor();
    assert.equal(publications.length, 0);
    eastZones = [east];
    const save = pricing.getByRole("button", { name: "Save stadium template" });
    assert.ok(
      await publish.evaluate(
        (button) =>
          Math.abs(
            button.getBoundingClientRect().right -
              button.parentElement.getBoundingClientRect().right,
          ) < 1,
      ),
    );
    assert.ok(
      await publish.evaluate(
        (button) =>
          button.previousElementSibling.textContent.trim() === "Save stadium template",
      ),
    );
    await save.click();
    await dialogButton(/Save stadium template/, "Cancel").click();
    assert.equal(Number(await eastPrice.inputValue()), 75.5);
    await save.click();
    await dialogButton(/Save stadium template/, "Save template").click();
    const templateSaved = pricing
      .getByLabel("Notifications")
      .getByText(/Stadium template saved/);
    await templateSaved.waitFor();
    await templateSaved.waitFor({ state: "hidden", timeout: 4500 });
    assert.equal(publications.length, 0);
    await eastPrice.fill("1");
    await p.getByRole("button", { name: "Apply saved prices" }).click();
    await p.getByText(/Template applied/).waitFor();
    assert.equal(Number(await eastPrice.inputValue()), 75.5);
    const publishedList = p.waitForResponse((r) =>
      r.url().includes("/api/matches?published=false"),
    );
    await publish.evaluate((button) => {
      button.click();
      button.click();
    });
    await publishedList;
    await p.getByText("Match published.").waitFor();
    await pricing.waitFor({ state: "hidden" });
    await p.getByRole("button", { name: "Set prices" }).waitFor({ state: "hidden" });
    assert.deepEqual(publications, [
      {
        zonePrices: [{ zoneId: 31, price: 75.5 }],
        maxTicketsPerUser: 4,
        pricingRevision: "draft-2",
        automaticZoneIds: [],
      },
    ]);
    console.log(
      "PASS: assigned stadium, incompatible and stale zones, publication payload.",
    );
    draftMatch.published = false;
    draftMatch.stadiumId = 8;
    await p.getByRole("button", { name: "Refresh", exact: true }).click();
    await p.getByRole("button", { name: "Review bulk publication" }).click();
    await p.getByRole("checkbox", { name: /East/ }).check();
    const selectAll = p.getByRole("checkbox", { name: /Select all eligible matches/ });
    await selectAll.uncheck();
    assert.equal(await p.getByRole("checkbox", { name: /East/ }).isChecked(), false);
    await selectAll.check();
    assert.equal(await p.getByRole("checkbox", { name: /East/ }).isChecked(), true);
    const confirmBatch = p.getByRole("button", { name: "Publish selected (1)" });
    await confirmBatch.click();
    await dialogButton(/Publish selected matches/, "Cancel").click();
    assert.equal(batches.length, 0);
    await confirmBatch.click();
    await dialogButton(/Publish selected matches/, "Publish matches").click();
    await p.getByText(/generated 100 seats/).waitFor();
    assert.deepEqual(batches, [
      {
        matches: [
          {
            matchId: 2,
            stadiumId: 8,
            kickoffAt: draftMatch.kickoffAt,
            revision: "revision-1",
          },
        ],
      },
    ]);
    draftQuote = {
      revision: "published-1",
      published: true,
      zonePrices: [
        {
          zoneId: 31,
          name: "East",
          category: "STANDARD",
          price: 75.5,
          automaticPrice: 60,
          manual: true,
        },
      ],
    };
    await chooseFilter(p.getByRole("combobox", { name: "Publication status" }), "true");
    await p.getByRole("button", { name: "Edit prices" }).click();
    const livePricing = p.getByRole("dialog", { name: /Edit prices for/ });
    await livePricing.getByText(/Standard .* Manual/).waitFor();
    assert.equal(await publish.count(), 0);
    await livePricing.getByRole("button", { name: /Restore automatic/ }).click();
    await livePricing.getByRole("button", { name: "Save match prices" }).click();
    await livePricing
      .getByText(/Existing reservations and orders are unchanged/)
      .waitFor();
    await livePricing.getByText(/Standard .* Automatic/).waitFor();
    assert.equal(Number(await eastPrice.inputValue()), 60);
    assert.equal(publications.length, 1);
    assert.ok(
      await livePricing
        .getByRole("button", { name: "Save match prices" })
        .evaluate(
          (button) => button.previousElementSibling.textContent.trim() === "Cancel",
        ),
    );
    await livePricing.getByRole("button", { name: "Close" }).click();
    console.log(
      "PASS: draft overrides, published price reset and reservation protection notice.",
    );
    await livePricing.waitFor({ state: "detached" });
    await p.getByRole("button", { name: "Pause sales" }).click();
    await p.getByText("Published · Sales paused").waitFor();
    assert.equal(draftMatch.salesPaused, true);
    await p.getByRole("button", { name: "Resume sales" }).click();
    await p.getByRole("button", { name: "Pause sales" }).waitFor();
    assert.equal(draftMatch.salesPaused, false);
    const fixtureStatus = p.getByRole("combobox", { name: "Status", exact: true });
    const updateStatus = p.getByRole("button", { name: "Update", exact: true });
    await chooseFilter(fixtureStatus, "CANCELLED");
    await updateStatus.click();
    await p
      .getByText(/Unused tickets will be refunded to their current owners/)
      .waitFor();
    await dialogButton(/Cancel match permanently/, "Cancel").click();
    await p.locator("dialog[open]").waitFor({ state: "detached" });
    assert.equal(cancellations, 0);
    await updateStatus.click();
    await dialogButton(/Cancel match permanently/, "Cancel match").click();
    await p.getByText("Cancelled permanently").waitFor();
    assert.equal(cancellations, 1);
    assert.equal(await fixtureStatus.count(), 0);
    console.log("PASS: permanent match cancellation requires explicit confirmation.");
    const qrTab = p.getByRole("button", { name: "QR check-in" });
    await qrTab.click();
    const qrInput = p.getByLabel("Ticket QR code");
    const checkIn = p.getByRole("button", { name: "Check in and mark as used" });
    await p.getByText(/A successful check-in marks the ticket as used/).waitFor();
    assert.equal(await checkIn.isDisabled(), true);
    const admission = p.getByRole("combobox", { name: "Admission match" });
    assert.equal(await qrInput.isDisabled(), true);
    // Feed one test frame through the camera adapter. Scanning must never admit automatically.
    await p.evaluate(() => {
      window.BarcodeDetector = class {
        async detect() {
          return [{ rawValue: "camera-ticket" }];
        }
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const frame = document.createElement("canvas");
        const stream = frame.captureStream(5);
        frame.getContext("2d").fillRect(0, 0, 20, 20);
        window.cameraTestTrack = stream.getVideoTracks()[0];
        return stream;
      };
    });
    await chooseFilter(admission, "2");
    await p.getByText("Checking admission for").waitFor();
    await p.getByRole("button", { name: "Scan with camera" }).click();
    await p.waitForFunction(() => window.cameraTestTrack?.readyState === "ended");
    assert.equal(await qrInput.inputValue(), "camera-ticket");
    assert.equal(checkIns, 0);
    await qrInput.fill("");
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Permission denied", "NotAllowedError");
      };
    });
    await p.getByRole("button", { name: "Scan with camera" }).click();
    await p.getByText(/Camera unavailable/).waitFor();
    assert.equal(checkIns, 0);
    assert.equal(await checkIn.isDisabled(), true);
    await qrInput.fill("must-clear-on-match-change");
    await chooseFilter(admission, "1");
    assert.equal(await qrInput.inputValue(), "");
    assert.equal(await checkIn.isDisabled(), true);
    await qrInput.fill("  fixture-qr-1  ");
    assert.equal(checkIns, 0);
    await clickTwice(checkIn);
    const success = p.getByRole("heading", {
      name: "Valid ticket — check-in successful",
    });
    await success.waitFor();
    assert.equal(checkIns, 1);
    await p.getByText("Ticket #21 · Match #1").waitFor();
    await p.getByText("Zone North · Row 3 · Seat 1").waitFor();
    assert.equal(await qrInput.inputValue(), "");
    await p.getByRole("button", { name: "Scan with camera" }).click();
    await p.getByText(/Camera unavailable/).waitFor();
    assert.equal(await success.count(), 0);
    assert.equal(checkIns, 1);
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
    console.log(
      "PASS: QR warning, check-in, repeat scan, invalid code and request recovery.",
    );
    await followNavigation("KPI");
    await p.getByText("15.5%", { exact: true }).waitFor();
    await p.getByText(/4,321\.00\s*DH/).waitFor();
    await p.getByText(/The PBIX file is stored/).waitFor();
    await p.getByLabel("Kickoff from").fill("2026-12-01");
    await p.getByLabel("Kickoff to").fill("2026-12-31");
    const filteredKpi = p.waitForResponse((res) =>
      res.url().includes("/kpi/summary?from=2026-12-01&to=2026-12-31"),
    );
    await p.getByRole("button", { name: "Apply dates" }).click();
    await filteredKpi;
    await p.getByRole("button", { name: "Sign out" }).click();
    await p.waitForURL(root + "login");
    await p.getByLabel("Email", { exact: true }).fill("manager@example.com");
    await p.getByLabel("Password", { exact: true }).fill("Example123!");
    await p.getByRole("button", { name: "Continue" }).click();
    await p.getByRole("heading", { name: "Management" }).waitFor();
    await p.getByRole("button", { name: "Team popularity" }).click();
    await chooseFilter(
      p.getByRole("combobox", { name: "League", exact: true }),
      "Premier League",
    );
    await p.getByLabel("Find a club").fill("United");
    await chooseFilter(p.getByRole("combobox", { name: "Popularity tier" }), "2");
    await p.getByText("No matching clubs.").waitFor();
    await p.getByRole("button", { name: "Reset filters" }).click();
    await p.getByRole("button", { name: "Edit Barcelona" }).waitFor();
    await p.getByLabel("Find a club").fill("United");
    assert.equal(await p.getByRole("button", { name: "Edit Barcelona" }).count(), 0);
    await p.getByRole("button", { name: "Edit Manchester United FC" }).click();
    await chooseFilter(p.getByRole("combobox", { name: /Popularity for/ }), "4");
    await p.getByRole("button", { name: "Save rating" }).click();
    await p.getByText("Manchester United FC updated to tier 4.").waitFor();
    await p
      .getByRole("button", { name: "Edit Manchester United FC" })
      .locator("..")
      .getByText(/4 . International .1\.20/)
      .waitFor();
    assert.equal(await p.getByRole("button", { name: "Users" }).count(), 0);
    await qrTab.click();
    await checkIn.waitFor();
    assert.equal(await p.getByRole("button", { name: "Teams" }).count(), 0);
    await p.getByRole("button", { name: "Matches and pricing" }).click();
    await p.getByText("Imported matches").waitFor();
    // This independent publication-cutoff fixture must start as an uncancelled draft.
    draftMatch.published = false;
    draftMatch.status = "TIMED";
    draftQuote = null;
    draftMatch.kickoffAt = future(179);
    await p.getByRole("button", { name: "Refresh", exact: true }).click();
    await p.getByText(/Publication closed/).waitFor();
    await setPrices.click();
    await publish.waitFor();
    assert.equal(await publish.isDisabled(), true);
    await p.keyboard.press("Escape");
    assert.equal(await p.getByText("Sync football data").count(), 0);
    await p.goto(root + "matches/1");
    await p.getByText("Zone prices and availability").waitFor();
    assert.equal(
      await p.getByText(/Official resale|Add to cart|Reserve seats/).count(),
      0,
    );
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
