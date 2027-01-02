import { z } from "zod";
import {
  bookingOpen,
  cents,
  remaining,
  seatAvailable,
  timestamp,
} from "../../../shared/lib/rules.js";

const seatDetails = z.object({
  id: z.number().int().positive(),
  matchId: z.number().int().positive(),
  zoneId: z.number().int().positive(),
  price: z.number().nonnegative(),
});

const lockResponse = z.object({
  matchId: z.number().int().positive(),
  lockExpiresAt: z.string(),
  seats: z
    .array(
      seatDetails.extend({
        status: z.literal("LOCKED"),
        lockExpiresAt: z.string(),
        zoneName: z.string(),
        seatRow: z.union([z.number(), z.string()]),
        seatNumber: z.number().int(),
      }),
    )
    .min(1)
    .max(10),
});

export function guestSelection(selection, matchId) {
  const result = z
    .object({
      matchId: z.literal(matchId),
      zone: z.number().int().positive(),
      picks: z
        .array(
          z.object({
            id: z.number().int().positive(),
            page: z.number().int().min(0).max(999999),
          }),
        )
        .max(10),
    })
    .safeParse(selection);
  if (
    !result.success ||
    new Set(result.data.picks.map((p) => p.id)).size !== result.data.picks.length
  )
    return null;
  return result.data;
}

// Preserve click order even when pages or the server return a different order.
export function availableSelection(ids, rows, matchId, zoneId, now = Date.now()) {
  const wanted = new Set(ids);
  const found = new Map();
  for (const seat of rows) {
    if (!wanted.has(seat?.id)) continue;
    const valid =
      !found.has(seat.id) &&
      seat.matchId === matchId &&
      seat.zoneId === zoneId &&
      seatDetails.safeParse(seat).success &&
      seatAvailable(seat, now);
    found.set(seat.id, valid ? seat : null);
  }
  return [...wanted].map((id) => found.get(id)).filter(Boolean);
}

export async function reserveSeats({
  match,
  zoneId,
  selected,
  allPages,
  post,
  signal,
  recoverHolds,
}) {
  const path = "/matches/" + match.id + "/seats";
  const seatIds = selected.map((seat) => seat.id);
  if (!seatIds.length || seatIds.length > 10 || new Set(seatIds).size !== seatIds.length)
    return { outcome: "invalid" };

  let rows;
  try {
    rows = await allPages(path, {
      params: { zoneId },
      publicOnly: true,
      signal,
    });
  } catch {
    return { outcome: "unverified" };
  }
  if (signal.aborted || !bookingOpen(match)) return { outcome: "closed" };

  const fresh = availableSelection(seatIds, rows, match.id, zoneId);
  if (
    fresh.length !== selected.length ||
    fresh.some((s, i) => cents(s.price) !== cents(selected[i].price))
  ) {
    // Never submit a smaller or differently priced selection without review.
    return { outcome: "changed", ids: fresh.map((seat) => seat.id) };
  }

  let response;
  try {
    response = await post(path + "/lock", {
      seatIds,
      expectedPrices: Object.fromEntries(
        fresh.map((seat) => [seat.id, Number(seat.price)]),
      ),
    });
  } catch (error) {
    const status = error.response?.status;
    if (status === 409) {
      const code = error.response.data?.code;
      if (code === "PRICE_CHANGED") return { outcome: "changed" };
      if (code === "BOOKING_CLOSED") return { outcome: "closed" };
      if (["SALES_PAUSED", "HOLD_EXISTS", "TICKET_LIMIT"].includes(code))
        return { outcome: "rejected", error };
      return { outcome: "conflict" };
    }
    if (status >= 400 && status < 500 && status !== 408)
      return { outcome: "rejected", error };
    response = null;
  }

  const result = verifyHold(response, match.id, zoneId, fresh);
  if (result.outcome !== "uncertain" || !recoverHolds || signal.aborted) return result;
  // Only an exact match from the authenticated buyer's live holds can prove ownership.
  try {
    const holds = await recoverHolds(signal);
    for (const hold of holds) {
      const recovered = verifyHold(hold, match.id, zoneId, fresh);
      if (recovered.outcome === "locked") return recovered;
    }
  } catch {
    // Never repeat the write when the status check fails.
  }
  return result;
}

function verifyHold(response, expectedMatch, zoneId, fresh) {
  const seatIds = fresh.map((seat) => seat.id);
  const parsed = lockResponse.safeParse(response);
  if (!parsed.success) return { outcome: "uncertain" };
  const { matchId, seats, lockExpiresAt } = parsed.data;
  const locked = new Map(seats.map((seat) => [seat.id, seat]));
  if (
    matchId !== expectedMatch ||
    seats.length !== seatIds.length ||
    fresh.some((seat) => {
      const held = locked.get(seat.id);
      return (
        !held ||
        held.matchId !== matchId ||
        held.zoneId !== zoneId ||
        cents(held.price) !== cents(seat.price) ||
        timestamp(held.lockExpiresAt) !== timestamp(lockExpiresAt)
      );
    })
  )
    return { outcome: "uncertain" };
  if (remaining(lockExpiresAt) === null) return { outcome: "uncertain" };
  if (remaining(lockExpiresAt) === 0) return { outcome: "expired" };

  return {
    outcome: "locked",
    booking: {
      matchId,
      seats: seatIds.map((id) => locked.get(id)),
      expiresAt: lockExpiresAt,
    },
  };
}
