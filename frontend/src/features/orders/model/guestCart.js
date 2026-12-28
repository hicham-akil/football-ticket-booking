import { z } from "zod";

const key = "footpass.guestCart";
const id = z.number().int().positive();
const schema = z
  .object({
    matchId: id,
    zoneId: id,
    page: z.number().int().min(0).max(999999).optional(),
    pages: z.array(z.number().int().min(0).max(999999)).min(1).max(10),
    seats: z
      .array(
        z.object({
          id,
          page: z.number().int().min(0).max(999999).optional(),
          matchId: id,
          zoneId: id,
          price: z.number().nonnegative(),
          zoneName: z.string(),
          seatRow: z.union([z.number(), z.string()]),
          seatNumber: id,
        }),
      )
      .min(1)
      .max(10),
  })
  .refine(
    (d) =>
      new Set(d.seats.map((s) => s.id)).size === d.seats.length &&
      d.seats.every((s) => s.zoneId === d.zoneId && s.matchId === d.matchId),
  );

export function reviewSelection(draft, matchId) {
  if (!draft || draft.matchId !== matchId) return null;
  const { seats, zoneId, pages } = draft;
  return {
    zone: zoneId,
    page: draft.page ?? pages[0],
    picks: seats.map((seat, index) => ({
      id: seat.id,
      page: seat.page ?? pages[index] ?? pages[0],
    })),
    // Older carts recorded only the distinct pages, without per-seat positions.
    pages: seats.some((seat) => seat.page == null) ? pages : [],
  };
}

let memory;
export function readDraft() {
  if (memory !== undefined) return memory;
  try {
    return schema.safeParse(JSON.parse(sessionStorage.getItem(key))).data ?? null;
  } catch {
    return null;
  }
}

export function saveDraft(value) {
  memory = value ? schema.parse(value) : null;
  try {
    if (memory) sessionStorage.setItem(key, JSON.stringify(memory));
    else sessionStorage.removeItem(key);
  } catch {
    /* Keep the selection in memory when storage is blocked. */
  }
}
