import { seatAvailable } from "../../../shared/lib/rules.js";

// Numbering is the only adjacency information provided by the inventory.
export function neighbors(seats, count, now = Date.now()) {
  if (!Number.isInteger(count) || count < 2 || count > 10) return [];
  const rows = new Map();
  for (const seat of seats) {
    if (
      seat.seatRow == null ||
      !Number.isInteger(seat.seatNumber) ||
      !seatAvailable(seat, now)
    )
      continue;
    const row = JSON.stringify([seat.matchId, seat.zoneId, seat.seatRow]);
    if (!rows.has(row)) rows.set(row, new Map());
    rows.get(row).set(seat.seatNumber, seat);
  }
  for (const row of rows.values()) {
    for (const start of [...row.keys()].sort((x, y) => x - y)) {
      const run = Array.from({ length: count }, (_, i) => row.get(start + i));
      if (run.every(Boolean) && new Set(run.map((s) => s.id)).size === count) return run;
    }
  }
  return [];
}

export function sections(stands) {
  const compass = ["north", "east", "south", "west"];
  const directions = stands.map((s) =>
    compass.indexOf(s.zoneName?.toLowerCase().split(" ")[0]),
  );
  const cardinal =
    stands.length === 4 && new Set(directions).size === 4 && !directions.includes(-1);
  const weights = stands.map((s) => (s.totalSeats > 0 ? Math.sqrt(s.totalSeats) : 1));
  const total = weights.reduce((n, w) => n + w, 0);
  let start = (-Math.PI * weights[0]) / total;
  return stands.map((s, i) => {
    const width = cardinal ? Math.PI / 2 : (2 * Math.PI * weights[i]) / total;
    const angle = cardinal ? (directions[i] - 0.5) * width : start;
    start += width;
    return { angle, width, blocks: Math.max(1, Math.round((12 * width) / Math.PI)) };
  });
}
