import test from "node:test";
import assert from "node:assert/strict";
import { neighbors, sections } from "../src/features/matches/model/seatGuide.js";
import { kickoff } from "../src/shared/lib/formatters.js";

test("consecutive seats require one row, stand, match and available inventory", () => {
  const first = {
    id: 1,
    seatNumber: 4,
    seatRow: "A",
    zoneId: 1,
    matchId: 5,
    status: "AVAILABLE",
  };
  const second = { ...first, id: 2, seatNumber: 5 };
  assert.deepEqual(neighbors([second, first], 2), [first, second]);
  for (const patch of [
    { status: "SOLD" },
    { status: "LOCKED" },
    { seatRow: "B" },
    { seatNumber: 6 },
    { zoneId: 2 },
    { matchId: 6 },
    { id: 1 },
  ])
    assert.deepEqual(neighbors([first, { ...second, ...patch }], 2), []);
  assert.deepEqual(neighbors([first, second], 3), []);
});

test("map positions compass stands and sizes unnamed sections using inventory", () => {
  const compass = sections(
    ["South", "North", "West", "East"].map((name) => ({ zoneName: name + " Stand" })),
  );
  assert.equal(compass[0].angle - compass[1].angle, Math.PI);
  const other = sections([{ totalSeats: 400 }, { totalSeats: 100 }]);
  assert.ok(other[0].width > other[1].width);
  assert.equal(other[0].width + other[1].width, 2 * Math.PI);
});
test("kickoff labels include the local UTC offset only for known instants", () => {
  assert.match(kickoff("2026-08-01T17:00:00"), /UTC/);
  assert.equal(kickoff(null), "Date to be confirmed");
  assert.equal(kickoff("2026-08-01"), "1 Aug 2026");
});
