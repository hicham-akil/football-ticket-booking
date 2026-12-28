import test from "node:test";
import assert from "node:assert/strict";
import { filterQuery } from "../src/shared/lib/filters.js";
import { seatLabel } from "../src/shared/lib/formatters.js";
import { belongsToBooking } from "../src/features/orders/model/orderSafety.js";

test("advanced match filters survive pagination without changing price", () => {
  const { query, error } = filterQuery(
    new URLSearchParams("search=+Rabat+&maxPrice=350.50&availableOnly=true&page=2"),
  );
  assert.equal(error, "");
  assert.equal(query.get("search"), "Rabat");
  assert.equal(query.get("maxPrice"), "350.50");
  assert.equal(query.get("availableOnly"), "true");
  assert.equal(query.get("page"), "2");
  for (const price of ["-1", "1.001", "NaN"])
    assert.ok(filterQuery(new URLSearchParams({ maxPrice: price })).error);
});
test("seat labels separate numeric rows and seat numbers", () => {
  assert.equal(
    seatLabel({ zoneName: "North", seatRow: 12, seatNumber: 3 }),
    "North · Row 12 · Seat 3",
  );
  assert.equal(seatLabel({ seatRow: "A", seatNumber: 1 }), "Row A · Seat 1");
});
test("recovered orders require the current owner, match and exact seats", () => {
  const booking = { matchId: 3, seats: [{ id: 7 }] };
  const order = { id: 2, userId: 1, matchId: 3, items: [{ seatId: 7 }] };
  assert.ok(belongsToBooking(order, booking, 1));
  for (const change of [{ userId: 2 }, { matchId: 4 }, { items: [{ seatId: 8 }] }])
    assert.equal(belongsToBooking({ ...order, ...change }, booking, 1), false);
});
