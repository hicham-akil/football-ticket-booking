import test from "node:test";
import assert from "node:assert/strict";
import {
  verifyCancellation,
  matchingOrder,
} from "../src/features/orders/model/orderSafety.js";

const now = Date.now();
const order = {
  userId: 1,
  id: 2,
  matchId: 3,
  items: [{ seatId: 5 }, { seatId: 7 }],
  status: "PAID",
  kickoffAt: now + 10000,
  orderedAt: now,
};
const tickets = [7, 5].map((seatId) => ({
  seatId,
  matchId: 3,
  orderId: 2,
  status: "VALID",
}));

test("paid cancellation requires every original seat, valid and owned, before kickoff", () => {
  verifyCancellation(order, order, 1, tickets, now);
  for (const list of [
    [],
    tickets.slice(1),
    [tickets[0], tickets[0]],
    [tickets[0], { ...tickets[1], status: "FOR_SALE" }],
    [tickets[0], { ...tickets[1], status: "USED" }],
  ]) {
    assert.throws(() => verifyCancellation(order, order, 1, list, now));
  }
  assert.throws(() => verifyCancellation(order, order, 1, tickets, order.kickoffAt));
  assert.throws(() => verifyCancellation(order, order, 4, tickets, now));
});

test("fresh pending orders only, no status changes or expiring holds", () => {
  const pending = { ...order, status: "PENDING" };
  verifyCancellation(pending, pending, 1, [], now);
  for (const current of [
    order,
    null,
    { ...pending, orderedAt: null },
    { ...pending, orderedAt: now - 900000 },
  ])
    assert.throws(() => verifyCancellation(pending, current, 1, [], now));
});

test("creation recovery requires one recent exact match", () => {
  const booking = { matchId: 3, seats: [{ id: 7 }, { id: 5 }], attemptedAt: now };
  assert.equal(matchingOrder([order], booking, 1), order);
  for (const list of [
    [order, order],
    [{ ...order, orderedAt: now - 10000 }],
    [{ ...order, userId: 4 }],
    [{ ...order, items: [{ seatId: 7 }] }],
  ])
    assert.equal(matchingOrder(list, booking, 1), null);
});
