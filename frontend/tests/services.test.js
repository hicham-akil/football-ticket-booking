import test from "node:test";
import assert from "node:assert/strict";
import { api, publicApi } from "../src/shared/api/axios.js";
import { allPages, seatPages, errorText } from "../src/shared/api/services.js";
import { date, money } from "../src/shared/lib/formatters.js";
import { unlockSeats, seatsPath } from "../src/features/matches/api/matchService.js";
import { ordersPath, cancelOrder } from "../src/features/orders/api/orderService.js";
import { myTicketsPath } from "../src/features/tickets/api/ticketService.js";
import {
  myListingsPath,
  reserveListing,
  payForListing,
} from "../src/features/resale/api/resaleService.js";
import {
  resourcesPath,
  saveResource,
  publishMatch,
} from "../src/features/admin/api/adminService.js";

test("filters keep the existing page sizes, parameters and enum values", () => {
  assert.equal(
    ordersPath(1, "PENDING", "DECLINED"),
    "/orders?page=1&size=10&status=PENDING&paymentStatus=DECLINED",
  );
  assert.equal(
    myTicketsPath(0, "FOR_SALE"),
    "/tickets/me?page=0&size=12&status=FOR_SALE",
  );
  assert.equal(myListingsPath(2, ""), "/resale/me?page=2&size=12");
  assert.equal(resourcesPath("zones", 7, 0), "/stadiums/7/zones?size=10&page=0");
  assert.equal(seatsPath(4, 9), "/matches/4/seats?zoneId=9");
});

test("admin search uses the resource parameter and encodes user input", () => {
  assert.equal(
    resourcesPath("competitions", null, 1, " Premier League "),
    "/competitions?size=10&page=1&name=Premier+League",
  );
  assert.equal(
    resourcesPath("matches", null, 0, "City & Park"),
    "/matches?size=10&page=0&search=City+%26+Park",
  );
  assert.equal(resourcesPath("matches", null, 2, " "), "/matches?size=10&page=2");
});

test("public pagination unwraps each page and keeps filters", async (t) => {
  const previous = publicApi.defaults.adapter;
  t.after(() => {
    publicApi.defaults.adapter = previous;
  });
  publicApi.defaults.adapter = async ({ url, params }) => {
    assert.equal(url, "/matches/4/seats");
    assert.deepEqual(params, { zoneId: 9, page: params.page, size: 100 });
    return {
      status: 200,
      data: {
        data: {
          content: [params.page],
          last: params.page === 1,
          totalPages: 2,
        },
      },
    };
  };
  assert.deepEqual(
    await allPages("/matches/4/seats", {
      publicOnly: true,
      params: { zoneId: 9 },
    }),
    [0, 1],
  );
});

test("domain mutations preserve verbs, payloads and empty responses", async (t) => {
  const previous = api.defaults.adapter;
  t.after(() => {
    api.defaults.adapter = previous;
  });
  const requests = [];
  api.defaults.adapter = async ({ method, url, data }) => {
    requests.push([method, url, data && JSON.parse(data)]);
    return { status: 204 };
  };
  const payment = { paymentReference: "test", accepted: true };
  const pricing = {
    zonePrices: [{ zoneId: 9, price: 50 }],
    maxTicketsPerUser: 4,
  };
  assert.equal(await unlockSeats(4, [12]), null);
  await cancelOrder(5);
  await reserveListing(6);
  await payForListing(6, payment);
  await saveResource("zones", 7, null, { name: "North" });
  await saveResource("zones", 7, 9, { name: "West" });
  await saveResource("users", null, 8, { role: "MANAGEMENT" });
  await publishMatch(4, pricing);
  assert.deepEqual(requests, [
    ["post", "/matches/4/seats/unlock", { seatIds: [12] }],
    ["post", "/orders/5/cancel", undefined],
    ["post", "/resale/6/reserve", undefined],
    ["post", "/resale/6/pay", payment],
    ["post", "/stadiums/7/zones", { name: "North" }],
    ["put", "/zones/9", { name: "West" }],
    ["patch", "/users/8", { role: "MANAGEMENT" }],
    ["post", "/admin/matches/4/publish", pricing],
  ]);
});

test("English formatting retains MAD, unknown dates and server validation details", () => {
  assert.match(money(200), /MAD\s*200\.00/);
  assert.equal(date(null), "Date to be confirmed");
  assert.equal(
    errorText({ response: { status: 429, headers: { "retry-after": "15" } } }),
    "Too many attempts. Try again in 15 seconds.",
  );
  assert.equal(
    errorText({
      response: {
        status: 403,
        data: { fieldErrors: { email: "Invalid email" } },
      },
    }),
    "Access denied. — Invalid email",
  );
});

test("request failures explain connectivity and timeout without claiming an action failed", () => {
  assert.equal(
    errorText({ code: "ERR_NETWORK", message: "Network Error" }),
    "Could not reach FootPass. Check your connection.",
  );
  assert.equal(
    errorText({ code: "ECONNABORTED", message: "timeout of 20000ms exceeded" }),
    "The request timed out. Check the latest status before trying again.",
  );
  assert.equal(
    errorText({ response: { status: 503, data: { message: "Request failed" } } }),
    "Service temporarily unavailable.",
  );
  assert.equal(
    errorText({ response: { status: 500, data: { message: "Internal Server Error" } } }),
    "FootPass could not complete the request.",
  );
  assert.equal(
    errorText(new Error("The stadium zones have changed.")),
    "The stadium zones have changed.",
  );
});

test("seat inventory reads only visible and selected pages", async (t) => {
  const previous = publicApi.defaults.adapter;
  t.after(() => {
    publicApi.defaults.adapter = previous;
  });
  const calls = [];
  publicApi.defaults.adapter = async ({ params }) => {
    calls.push(params.page);
    return { status: 200, data: { data: { content: [params.page], totalPages: 100 } } };
  };
  const result = await seatPages("/matches/1/seats", {
    zoneId: 1,
    page: 4,
    pages: [1, 1, 4, 8],
  });
  assert.deepEqual(calls, [4, 1, 8]);
  assert.deepEqual(result.content, [4]);
  assert.deepEqual(result.rows, calls);
});
