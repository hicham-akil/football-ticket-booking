import test from "node:test";
import assert from "node:assert/strict";
import { resaleState } from "../src/features/resale/model/resaleState.js";

const now = Date.parse("2026-12-21T10:00:00Z");
const buyer = { id: 11, role: "SUPPORTER" };
const held = {
  id: 8,
  sellerId: 12,
  buyerId: 11,
  status: "RESERVED",
  paymentStatus: "NOT_ATTEMPTED",
  reservedUntil: now + 60000,
  kickoffAt: now + 3600000,
};
const state = (changes) => resaleState({ ...held, ...changes }, "8", buyer, now);

test("each new listing replaces the previous buyer's payment eligibility", () => {
  assert.equal(state({}).canPay, true);
  assert.equal(state({ buyerId: 13 }).canPay, false);
  assert.equal(state({ buyerId: null }).canPay, false);
  assert.equal(state({ status: "WITHDRAWN" }).canPay, false);
  const released = state({ status: "ACTIVE", buyerId: null, reservedUntil: null });
  assert.equal(released.canReserve, true);
  assert.equal(released.canPay, false);
});

test("expiry never turns a server reservation into an active listing", () => {
  for (const reservedUntil of [now, now - 1, null, "invalid"]) {
    const current = state({ reservedUntil });
    assert.equal(current.canPay, false);
    assert.equal(current.canReserve, false);
  }
  assert.equal(state({ reservedUntil: now + 1 }).canPay, true);
});

test("only a sold listing for this buyer confirms a purchase", () => {
  const sold = { status: "SOLD", paymentStatus: "ACCEPTED", reservedUntil: null };
  assert.equal(state(sold).purchased, true);
  assert.equal(state(sold).canPay, false);
  assert.equal(state({ ...sold, buyerId: 13 }).purchased, false);
  assert.equal(state({ paymentStatus: "ACCEPTED" }).canPay, false);
  assert.equal(state({ paymentStatus: "DECLINED" }).canPay, true);
});

test("failed refresh, mismatched ID and unauthorized viewers expose no actions", () => {
  for (const result of [
    resaleState(null, "8", buyer, now),
    state({ id: 9 }),
    resaleState(held, "8", null, now),
    resaleState(held, "8", { ...buyer, role: "ADMIN" }, now),
    state({ sellerId: buyer.id, status: "ACTIVE", buyerId: null }),
    state({ kickoffAt: now, status: "ACTIVE", buyerId: null }),
  ]) {
    assert.equal(result.canReserve || result.canPay || result.purchased, false);
  }
});
