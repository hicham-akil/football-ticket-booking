import test from "node:test";
import assert from "node:assert/strict";
import { before } from "../src/shared/lib/rules.js";
import {
  readDraft,
  saveDraft,
  reviewSelection,
} from "../src/features/orders/model/guestCart.js";

test("publication closes at exactly three hours, including UTC date boundaries", () => {
  const now = Date.parse("2027-01-01T22:00:00Z");
  assert.equal(before("2027-01-02T01:00:01", 3, now), true);
  for (const blocked of ["2027-01-02T01:00:00", "2027-01-02T00:59:59", null, "bad"])
    assert.equal(before(blocked, 3, now), false);
});

test("guest draft restores only matching seats and never accepts order state", () => {
  const seat = {
    id: 2,
    matchId: 1,
    zoneId: 4,
    price: 80,
    zoneName: "North",
    seatRow: 1,
    seatNumber: 2,
  };
  const draft = { matchId: 1, zoneId: 4, pages: [0], seats: [seat] };
  let value = null;
  globalThis.sessionStorage = {
    getItem: () => value,
    setItem: (_, v) => {
      value = v;
    },
    removeItem: () => {
      value = null;
    },
  };
  try {
    for (const bad of [
      "{",
      JSON.stringify({ ...draft, zoneId: 3 }),
      JSON.stringify({ ...draft, seats: [seat, seat] }),
    ]) {
      value = bad;
      assert.equal(readDraft(), null);
    }
    value = JSON.stringify({ ...draft, order: { id: 99 } });
    assert.deepEqual(readDraft(), draft);
    assert.deepEqual(reviewSelection(readDraft(), 1).picks, [{ id: 2, page: 0 }]);
    assert.equal(reviewSelection(readDraft(), 2), null);
    value = JSON.stringify({
      ...draft,
      page: 3,
      pages: [0, 3],
      seats: [
        { ...seat, page: 0 },
        { ...seat, id: 4, page: 3 },
      ],
    });
    assert.deepEqual(reviewSelection(readDraft(), 1), {
      zone: 4,
      page: 3,
      pages: [],
      picks: [
        { id: 2, page: 0 },
        { id: 4, page: 3 },
      ],
    });
    delete globalThis.sessionStorage;
    saveDraft(draft);
    assert.deepEqual(readDraft(), draft);
    saveDraft(null);
    assert.equal(readDraft(), null);
  } finally {
    delete globalThis.sessionStorage;
  }
});
