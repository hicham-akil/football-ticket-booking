import test from "node:test";
import assert from "node:assert/strict";
import {
  restoreBooking,
  resumeOrder,
  saveBooking,
} from "../src/features/orders/model/bookingState.js";

const now = Date.parse("2026-12-21T12:00:00Z");
const time = (minutes) => new Date(now + minutes * 60000).toISOString();
const seat = {
  id: 5,
  matchId: 1,
  zoneName: "North",
  seatRow: 2,
  seatNumber: 3,
  price: 90,
};
const lock = { matchId: 1, seats: [seat], expiresAt: time(10) };
const order = {
  id: 7,
  userId: 11,
  matchId: 1,
  status: "PENDING",
  orderedAt: time(0),
  items: [{ ...seat, id: 42, seatId: seat.id }],
};
const cart = { ...lock, order, expiresAt: time(15) };

function browser() {
  const entries = new Map();
  return {
    sessionStorage: {
      getItem: (k) => entries.get(k) ?? null,
      setItem: (k, v) => entries.set(k, v),
      removeItem: (k) => entries.delete(k),
    },
  };
}

test("reload restores existing locks, uncertainty and pending orders", () => {
  const host = browser();
  for (const value of [lock, { ...lock, uncertain: true }, cart]) {
    saveBooking(11, value, host);
    const restored = restoreBooking(11, now, host);
    assert.deepEqual(restored, value);
    assert.notEqual(restored, value);
  }
  saveBooking(11, null, host);
  assert.equal(restoreBooking(11, now, host), null);
});

test("corrupt JSON and inconsistent booking records cannot populate the cart", () => {
  const host = browser();
  host.sessionStorage.setItem("footpass.booking.11", "{");
  assert.equal(restoreBooking(11, now, host), null);
  for (const value of [
    true,
    {},
    { ...lock, matchId: -1 },
    { ...lock, seats: [] },
    { ...lock, seats: [null] },
    { ...lock, seats: [seat, seat] },
    { ...lock, seats: [{ ...seat, zoneName: {} }] },
    { ...lock, seats: [{ ...seat, price: -1 }] },
    { ...lock, uncertain: "false" },
    { ...lock, expiresAt: "bad" },
    { ...cart, order: { ...order, status: "PAID" } },
    { ...cart, order: { ...order, items: {} } },
    { ...cart, order: { ...order, matchId: 2 } },
    { ...cart, seats: [{ ...seat, id: 3 }] },
  ]) {
    saveBooking(11, value, host);
    assert.equal(restoreBooking(11, now, host), null);
  }
});

test("expired locks and pending orders cannot be restored or extended", () => {
  const host = browser();
  saveBooking(11, lock, host);
  assert.deepEqual(restoreBooking(11, now + 599999, host), lock);
  assert.equal(restoreBooking(11, now + 600000, host), null);
  saveBooking(11, { ...cart, expiresAt: time(90) }, host);
  assert.deepEqual(restoreBooking(11, now, host), cart);
  assert.equal(restoreBooking(11, now + 900000, host), null);
});

test("unknown deadlines remain unknown and protected", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  const host = browser();
  for (const value of [lock, { ...cart, order: { ...order, orderedAt: null } }]) {
    saveBooking(11, { ...value, expiresAt: null }, host);
    const restored = restoreBooking(11, now, host);
    assert.equal(restored.expiresAt, null);
    assert.equal(
      resumeOrder(restored, { ...order, id: 8 }, 11, () => false),
      null,
    );
  }
});

test("account switch, logout and clearing one cart preserve isolation", () => {
  const host = browser();
  saveBooking(11, cart, host);
  assert.equal(restoreBooking(12, now, host), null);
  assert.equal(restoreBooking(undefined, now, host), null);
  saveBooking(12, cart, host);
  assert.equal(restoreBooking(12, now, host), null);
  saveBooking(12, lock, host);
  assert.deepEqual(restoreBooking(12, now, host), lock);
  saveBooking(12, null, host);
  assert.deepEqual(restoreBooking(11, now, host), cart);
});

test("blocked storage and quota errors do not throw or restore a stale write", () => {
  const blocked = {
    get sessionStorage() {
      throw new Error("blocked");
    },
  };
  assert.equal(restoreBooking(11, now, blocked), null);
  saveBooking(11, lock, blocked);
  saveBooking(11, null, blocked);
  const host = browser();
  saveBooking(11, lock, host);
  host.sessionStorage.setItem = () => {
    throw new Error("quota");
  };
  saveBooking(11, cart, host);
  assert.equal(restoreBooking(11, now, host), null);
});

test("declining replacement keeps the original booking across reload", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  const host = browser();
  for (const current of [lock, cart]) {
    saveBooking(11, current, host);
    const confirm = t.mock.fn(() => false);
    const next = resumeOrder(
      restoreBooking(11, now, host),
      { ...order, id: 8 },
      11,
      confirm,
    );
    assert.equal(confirm.mock.callCount(), 1);
    assert.equal(next, null);
    assert.deepEqual(restoreBooking(11, now, host), current);
  }
});

test("confirmed replacement restores mapped seat IDs and the order's original deadline", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: now + 60000 });
  const host = browser();
  const next = resumeOrder(lock, order, 11, () => true);
  saveBooking(11, next, host);
  const restored = restoreBooking(11, Date.now(), host);
  assert.equal(restored.seats[0].id, seat.id);
  assert.equal(restored.order.items[0].id, 42);
  assert.equal(restored.expiresAt, time(15));
});

test("empty cart, same order and confirmed expiry need no replacement prompt", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  for (const current of [null, cart, { ...lock, expiresAt: time(0) }])
    assert.equal(resumeOrder(current, order, 11, assert.fail).order.id, order.id);
});

test("reject foreign, closed, unknown and expired orders even after a long confirmation", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  for (const change of [
    { userId: 12 },
    { status: "CANCELLED" },
    { orderedAt: null },
    { orderedAt: time(-15) },
  ])
    assert.equal(resumeOrder(null, { ...order, ...change }, 11, assert.fail), null);
  assert.equal(
    resumeOrder(lock, order, 11, () => {
      t.mock.timers.tick(900000);
      return true;
    }),
    null,
  );
});

test("a lost checkout stays recoverable after the seat hold expires", () => {
  const host = browser();
  const pending = { ...lock, uncertain: true };
  saveBooking(11, pending, host);
  assert.deepEqual(restoreBooking(11, now + 610000, host), pending);
});
