import test from "node:test";
import assert from "node:assert/strict";
import { resaleLimit } from "../src/features/tickets/model/ticketResale.js";
import { displayStatus } from "../src/features/orders/model/orderSafety.js";
import { resumeOrder } from "../src/features/orders/model/bookingState.js";
import { checkPayment } from "../src/features/orders/model/orderPayment.js";

const pending = {
  id: 41,
  userId: 1,
  matchId: 2,
  status: "PENDING",
  paymentStatus: "NOT_ATTEMPTED",
  expiresAt: new Date(Date.now() + 60000).toISOString(),
  items: [{ seatId: 22, price: 300 }],
};

test("a resale buyer can never charge more than the lower of paid price and face value", () => {
  assert.equal(resaleLimit({ originalPrice: 300, pricePaid: 250 }), 250);
  assert.equal(resaleLimit({ originalPrice: 300, pricePaid: 375 }), 300);
  assert.equal(resaleLimit({ originalPrice: 300 }), 300);
});

test("paid, refunded, expired and inconsistent order snapshots cannot resume", () => {
  assert.ok(resumeOrder(null, pending, 1));
  for (const [status, paymentStatus, label] of [
    ["PAID", "ACCEPTED", "PAID"],
    ["CANCELLED", "REFUNDED", "REFUNDED"],
    ["EXPIRED", "DECLINED", "EXPIRED"],
    ["PENDING", "ACCEPTED", "ACCEPTED"],
  ]) {
    const order = { ...pending, status, paymentStatus };
    assert.equal(displayStatus(order), label);
    assert.equal(resumeOrder(null, order, 1), null);
  }
  assert.equal(displayStatus(pending, Date.now() + 61000), "EXPIRED");
});

test("a server-expired order overrides the local timer before any payment submission", async () => {
  let submissions = 0;
  const outcome = await checkPayment({
    booking: { order: pending },
    userId: 1,
    accepted: true,
    get: async () => ({ ...pending, status: "EXPIRED" }),
    post: () => {
      submissions++;
    },
    isCurrent: () => true,
  });
  assert.equal(outcome.outcome, "expired");
  assert.equal(submissions, 0);
});
