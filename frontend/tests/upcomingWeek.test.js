import test from "node:test";
import assert from "node:assert/strict";
import {
  upcomingWeek,
  weekFixtures,
} from "../src/features/matches/model/upcomingWeek.js";

test("week query preserves UTC milliseconds and rolls across years without a suffix", () => {
  assert.deepEqual(upcomingWeek("2026-12-29T00:30:12.123+01:00"), {
    from: "2026-12-28T23:30:12.123",
    to: "2027-01-04T23:30:12.123",
  });
});

test("week covers exactly 168 hours across a leap day or offset change", () => {
  for (const now of ["2028-02-27T23:30:00Z", "2026-03-26T08:15:00-04:00"]) {
    const { from, to } = upcomingWeek(now);
    assert.equal(Date.parse(from + "Z"), Date.parse(now));
    assert.equal(Date.parse(to + "Z") - Date.parse(now), 604800000);
  }
});

test("only published fixtures within both inclusive boundaries appear, sorted without mutating the response", () => {
  const range = upcomingWeek("2026-12-01T12:00:00Z");
  const fixtures = [
    range.to,
    "2026-12-01T11:59:59.999",
    "bad",
    range.from,
    "2026-12-08T12:00:00.001",
    "2026-12-02T00:30:00+01:00",
    range.from,
  ].map((kickoffAt, id) => ({ id, kickoffAt, published: id !== 6 }));
  assert.deepEqual(
    weekFixtures(fixtures, range).map((m) => m.id),
    [3, 5, 0],
  );
  assert.equal(fixtures[0].id, 0);
  assert.deepEqual(weekFixtures([], range), []);
});
