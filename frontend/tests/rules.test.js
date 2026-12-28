import test from "node:test";
import assert from "node:assert/strict";
import {
  remaining,
  before,
  priceOK,
  qrOK,
  timestamp,
  bookingOpen,
  primaryBookingOpen,
  seatAvailable,
  orderExpiry,
  sumPrices,
} from "../src/shared/lib/rules.js";
const now = Date.parse("2026-12-20T15:00:00Z");
test("primary inventory does not close resale", () => {
  const match = {
    published: true,
    status: "TIMED",
    kickoffAt: "2026-12-21T15:00:00Z",
    availableSeats: 0,
  };
  assert.equal(bookingOpen(match, now), true);
  assert.equal(primaryBookingOpen(match, now), false);
  assert.equal(primaryBookingOpen({ ...match, availableSeats: 1 }, now), true);
  assert.equal(
    primaryBookingOpen({ ...match, availableSeats: 1, bookable: false }, now),
    false,
  );
});
test("implicit UTC", () => assert.equal(timestamp("2026-12-20T15:00:00"), now));
test("ten-minute seat hold", () => {
  assert.equal(remaining("2026-12-20T15:10:00", now), 600);
  assert.equal(remaining("2026-12-20T15:00:00", now), 0);
});
test("fifteen-minute order", () =>
  assert.equal(
    orderExpiry({ orderedAt: "2026-12-20T15:00:00" }),
    "2026-12-20T15:15:00.000Z",
  ));
test("server order deadlines take priority, including unknown deadlines", () => {
  const orderedAt = "2026-12-20T15:00:00";
  assert.equal(
    orderExpiry({ orderedAt, expiresAt: "2026-12-20T15:09:00" }),
    "2026-12-20T15:09:00.000Z",
  );
  for (const expiresAt of [null, "invalid"]) {
    assert.equal(orderExpiry({ orderedAt, expiresAt }), null);
  }
});
test("order without orderedAt", () => assert.equal(orderExpiry({}), null));
test("order with null orderedAt", () =>
  assert.equal(orderExpiry({ orderedAt: null }), null));
test("invalid order timestamp or expiration out of range", () => {
  for (const orderedAt of ["invalide", "", "2026-02-30T12:00:00", 8640000000000000])
    assert.equal(orderExpiry({ orderedAt }), null);
});
test("unknown expiration differs from zero seconds remaining", () => {
  for (const value of [undefined, null, "", "invalide", false, []]) {
    assert.ok(Number.isNaN(timestamp(value)));
    assert.equal(remaining(value, now), null);
  }
});
test("a lock without a reliable expiration stays unavailable", () => {
  for (const lockExpiresAt of [null, undefined, "invalide", false, "2026-02-30T12:00:00"])
    assert.equal(seatAvailable({ status: "LOCKED", lockExpiresAt }, now), false);
});
test("UTC offset and exact fifteen-minute boundary", () => {
  const expiry = orderExpiry({ orderedAt: "2026-12-20T15:45:00+01:00" });
  assert.equal(expiry, new Date(now).toISOString());
  assert.equal(remaining(expiry, now - 1), 1);
  assert.equal(remaining(expiry, now), 0);
  assert.equal(seatAvailable({ status: "LOCKED", lockExpiresAt: expiry }, now), true);
});
test("publication and status", () => {
  assert.ok(
    bookingOpen(
      { published: true, status: "TIMED", kickoffAt: "2026-12-20T15:01:00" },
      now,
    ),
  );
  assert.ok(
    !bookingOpen(
      { published: false, status: "TIMED", kickoffAt: "2026-12-20T15:01:00" },
      now,
    ),
  );
  assert.ok(
    !bookingOpen(
      { published: true, status: "FINISHED", kickoffAt: "2026-12-20T15:01:00" },
      now,
    ),
  );
});
test("expired seat hold", () => {
  assert.ok(
    seatAvailable({ status: "LOCKED", lockExpiresAt: "2026-12-20T14:59:00" }, now),
  );
  assert.ok(
    !seatAvailable({ status: "LOCKED", lockExpiresAt: "2026-12-20T15:10:00" }, now),
  );
  assert.ok(!seatAvailable({ status: "SOLD" }, now));
});
test("price cap and decimals", () => {
  assert.ok(priceOK("140.00", 140));
  assert.ok(!priceOK("140.01", 140));
  assert.ok(!priceOK("1.001", 140));
  assert.ok(!priceOK("", 140));
});
test("suspended QR code", () => {
  assert.ok(!qrOK({ status: "FOR_SALE", qrToken: "x" }));
  assert.ok(qrOK({ status: "VALID", qrToken: "x" }));
});
test("kickoff boundary", () => assert.ok(!before("2026-12-20T15:00:00", 0, now)));
test("sum in cents", () =>
  assert.equal(sumPrices([{ price: "0.10" }, { price: "0.20" }]), 0.3));
