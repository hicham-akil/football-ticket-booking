import test from "node:test";
import assert from "node:assert/strict";
import { resaleState } from "../src/features/resale/model/resaleState.js";

const now = Date.parse("2026-12-21T10:00:00Z");
const buyer = { id: 11, role: "SUPPORTER" };
const held = {
  id: 8,
  isSeller: false,
  isBuyer: true,
  canPay: true,
  canReserve: false,
  status: "RESERVED",
  paymentStatus: "NOT_ATTEMPTED",
  reservedUntil: now + 60000,
  kickoffAt: now + 3600000,
};
const state = (changes) => resaleState({ ...held, ...changes }, "8", buyer, now);

test("each new listing replaces the previous buyer's payment eligibility", () => {
  assert.equal(state({}).canPay, true);
  assert.equal(state({ isBuyer: false }).canPay, false);
  assert.equal(state({ isBuyer: undefined }).canPay, false);
  assert.equal(state({ status: "WITHDRAWN" }).canPay, false);
  const released = state({
    status: "ACTIVE",
    isBuyer: false,
    canReserve: true,
    reservedUntil: null,
  });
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
  assert.equal(state({ ...sold, isBuyer: false }).purchased, false);
  assert.equal(state({ paymentStatus: "ACCEPTED" }).canPay, false);
  assert.equal(state({ paymentStatus: "DECLINED" }).canPay, true);
});

test("failed refresh, mismatched ID and unauthorized viewers expose no actions", () => {
  for (const result of [
    resaleState(null, "8", buyer, now),
    state({ id: 9 }),
    resaleState(held, "8", null, now),
    resaleState(held, "8", { ...buyer, role: "ADMIN" }, now),
    state({ isSeller: true, status: "ACTIVE", isBuyer: false, canReserve: true }),
    state({ kickoffAt: now, status: "ACTIVE", isBuyer: false, canReserve: true }),
  ]) {
    assert.equal(result.canReserve || result.canPay || result.purchased, false);
  }
});

test("viewer permissions are required even with stale participant IDs", () => {
  assert.equal(state({ buyerId: 11, isBuyer: false }).canPay, false);
  assert.equal(state({ canPay: false }).canPay, false);
  assert.equal(
    state({ status: "ACTIVE", isBuyer: false, canReserve: false }).canReserve,
    false,
  );
  assert.equal(
    state({ status: "ACTIVE", isBuyer: false, isSeller: undefined, canReserve: true })
      .canReserve,
    false,
  );
});

test("kickoff closes resale payment even when an older reservation expires later", () => {
  assert.equal(state({ kickoffAt: now }).canPay, false);
});
