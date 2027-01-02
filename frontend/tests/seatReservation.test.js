import test from "node:test";
import assert from "node:assert/strict";
import {
  availableSelection,
  reserveSeats,
  guestSelection,
} from "../src/features/matches/model/seatReservation.js";
import { sumPrices } from "../src/shared/lib/rules.js";

const now = Date.parse("2026-12-21T12:00:00Z");
const time = (ms) => new Date(now + ms).toISOString();
const seats = [11, 24].map((id, i) => ({
  id,
  matchId: 7,
  zoneId: 3,
  zoneName: "North",
  seatRow: 2,
  seatNumber: i + 1,
  status: "AVAILABLE",
  price: i ? 10.2 : 15.1,
}));
const lock = {
  matchId: 7,
  lockExpiresAt: time(600000),
  seats: [...seats].reverse().map((s) => ({
    ...s,
    status: "LOCKED",
    lockExpiresAt: time(600000),
  })),
};

function setup(t) {
  t.mock.timers.enable({ apis: ["Date"], now });
  return {
    match: { id: 7, published: true, status: "TIMED", kickoffAt: time(3600000) },
    zoneId: 3,
    selected: seats,
    signal: new AbortController().signal,
    allPages: t.mock.fn(async () => [...seats].reverse()),
    post: t.mock.fn(async () => lock),
  };
}

test("revalidate the zone, lock exact IDs once and preserve order and total", async (t) => {
  const args = setup(t);
  const result = await reserveSeats(args);
  assert.deepEqual(args.allPages.mock.calls[0].arguments, [
    "/matches/7/seats",
    { params: { zoneId: 3 }, publicOnly: true, signal: args.signal },
  ]);
  assert.equal(args.post.mock.callCount(), 1);
  assert.deepEqual(args.post.mock.calls[0].arguments, [
    "/matches/7/seats/lock",
    { seatIds: [11, 24], expectedPrices: { 11: 15.1, 24: 10.2 } },
  ]);
  assert.equal(result.outcome, "locked");
  assert.equal(result.booking.expiresAt, lock.lockExpiresAt);
  assert.deepEqual(
    result.booking.seats.map((s) => s.id),
    [11, 24],
  );
  assert.equal(sumPrices(result.booking.seats), 25.3);
});

test("sold, missing, duplicate, foreign and unavailable seats never trigger a partial lock", async (t) => {
  const args = setup(t);
  const [first, second] = seats;
  for (const other of [
    [],
    [second, second],
    [{ ...second, status: "SOLD" }],
    [{ ...second, matchId: 8 }],
    [{ ...second, zoneId: 4 }],
    [{ ...second, price: null }],
    [{ ...second, status: "LOCKED", lockExpiresAt: time(1) }],
    [{ ...second, status: "LOCKED", lockExpiresAt: null }],
  ]) {
    const rows = [first, ...other];
    const result = await reserveSeats({ ...args, allPages: async () => rows });
    assert.deepEqual(result, { outcome: "changed", ids: [11] });
    assert.equal(sumPrices(availableSelection(result.ids, rows, 7, 3)), 15.1);
  }
  assert.equal(args.post.mock.callCount(), 0);
});

test("a price change retains available IDs for review without a POST", async (t) => {
  const args = setup(t);
  const rows = [seats[0], { ...seats[1], price: 11.5 }];
  const result = await reserveSeats({ ...args, allPages: async () => rows });
  assert.deepEqual(result, { outcome: "changed", ids: [11, 24] });
  assert.equal(sumPrices(availableSelection(result.ids, rows, 7, 3)), 26.6);
  assert.equal(args.post.mock.callCount(), 0);
});

test("a previous lock is selectable at the exact deadline", async (t) => {
  const args = setup(t);
  const rows = seats.map((s) => ({ ...s, status: "LOCKED", lockExpiresAt: time(0) }));
  const result = await reserveSeats({ ...args, allPages: async () => rows });
  assert.equal(result.outcome, "locked");
});

test("invalid selection, offline check, navigation and kickoff block submission", async (t) => {
  const args = setup(t);
  const offline = async () => {
    throw new Error("offline");
  };
  for (const [change, outcome] of [
    [{ selected: [] }, "invalid"],
    [{ selected: [seats[0], seats[0]] }, "invalid"],
    [{ allPages: offline }, "unverified"],
    [{ signal: AbortSignal.abort() }, "closed"],
    [{ match: { ...args.match, kickoffAt: time(0) } }, "closed"],
  ]) {
    assert.equal((await reserveSeats({ ...args, ...change })).outcome, outcome);
  }
  assert.equal(args.post.mock.callCount(), 0);
});

test("lock conflict, refusal, timeout and server failure never retry or create a cart", async (t) => {
  const args = setup(t);
  for (const [status, outcome] of [
    [409, "conflict"],
    [403, "rejected"],
    [408, "uncertain"],
    [503, "uncertain"],
    [undefined, "uncertain"],
  ]) {
    const post = t.mock.fn(async () => {
      const error = new Error("request failed");
      if (status) error.response = { status };
      throw error;
    });
    const result = await reserveSeats({ ...args, post });
    assert.equal(result.outcome, outcome);
    assert.equal(result.booking, undefined);
    assert.equal(post.mock.callCount(), 1);
  }
});

test("partial, mismatched and malformed confirmations cannot authorize checkout", async (t) => {
  const args = setup(t);
  const [a, b] = lock.seats;
  for (const response of [
    null,
    {},
    { ...lock, matchId: 8 },
    { ...lock, lockExpiresAt: null },
    { ...lock, seats: [a] },
    { ...lock, seats: [b, b] },
    ...[
      { id: 33 },
      { matchId: 9 },
      { zoneId: 8 },
      { status: "AVAILABLE" },
      { price: 99 },
      { lockExpiresAt: time(1) },
    ].map((change) => ({ ...lock, seats: [a, { ...b, ...change }] })),
  ]) {
    const result = await reserveSeats({ ...args, post: async () => response });
    assert.deepEqual(result, { outcome: "uncertain" });
  }
});

test("a lock that expires in transit never opens the cart", async (t) => {
  const args = setup(t);
  const post = async () => {
    t.mock.timers.tick(600000);
    return lock;
  };
  assert.deepEqual(await reserveSeats({ ...args, post }), { outcome: "expired" });
});

test("guest selections only restore valid pages from the same match", () => {
  const input = { matchId: 1, zone: 2, picks: [{ id: 7, page: 2 }] };
  assert.deepEqual(guestSelection(input, 1), input);
  assert.equal(guestSelection(input, 2), null);
  assert.equal(guestSelection({ ...input, picks: [{ id: 7, page: -1 }] }, 1), null);
});

test("lost lock response recovers only the same buyer's exact live prices and seats", async (t) => {
  const args = setup(t);
  args.post = t.mock.fn(async () => {
    throw new Error("offline");
  });
  for (const holds of [
    [],
    [{ ...lock, matchId: 9 }],
    [{ ...lock, seats: lock.seats.slice(1) }],
    [{ ...lock, seats: lock.seats.map((s) => ({ ...s, price: 300 })) }],
  ]) {
    assert.equal(
      (await reserveSeats({ ...args, recoverHolds: async () => holds })).outcome,
      "uncertain",
    );
  }
  const result = await reserveSeats({ ...args, recoverHolds: async () => [lock] });
  assert.equal(result.outcome, "locked");
  assert.equal(result.booking.expiresAt, lock.lockExpiresAt);
  assert.deepEqual(
    result.booking.seats.map((s) => s.id),
    [11, 24],
  );
  assert.equal(args.post.mock.callCount(), 5);
});

test("a paused fixture cannot start a new hold", async (t) => {
  const args = setup(t);
  args.match.salesPaused = true;
  assert.equal((await reserveSeats(args)).outcome, "closed");
  assert.equal(args.post.mock.callCount(), 0);
});

test("coded conflicts explain a changed price, closed match or existing hold without a second write", async (t) => {
  const args = setup(t);
  for (const [code, outcome] of [
    ["PRICE_CHANGED", "changed"],
    ["BOOKING_CLOSED", "closed"],
    ["HOLD_EXISTS", "rejected"],
    ["TICKET_LIMIT", "rejected"],
    ["SEAT_UNAVAILABLE", "conflict"],
  ]) {
    const post = t.mock.fn(async () => {
      throw { response: { status: 409, data: { code } } };
    });
    assert.equal((await reserveSeats({ ...args, post })).outcome, outcome);
    assert.equal(post.mock.callCount(), 1);
  }
});
