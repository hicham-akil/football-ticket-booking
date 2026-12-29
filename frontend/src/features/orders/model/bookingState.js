import { orderExpiry, remaining } from "../../../shared/lib/rules.js";

const validId = (id) => Number.isSafeInteger(id) && id > 0;
const key = (id) => "footpass.booking." + id;

function validSeats(seats, idField, matchId) {
  return (
    Array.isArray(seats) &&
    seats.length > 0 &&
    seats.length <= 10 &&
    seats.every(
      (seat) =>
        validId(seat?.[idField]) &&
        (seat.matchId == null || seat.matchId === matchId) &&
        Number.isFinite(seat.price) &&
        seat.price >= 0 &&
        [seat.zoneName, seat.seatRow, seat.seatNumber].every(
          (v) => v == null || typeof v === "string" || Number.isFinite(v),
        ),
    ) &&
    new Set(seats.map((seat) => seat[idField])).size === seats.length
  );
}

function validOrder(order, userId) {
  return (
    validId(order?.id) &&
    validId(order.matchId) &&
    (order.userId == null || order.userId === userId) &&
    order.status === "PENDING" &&
    (order.paymentStatus == null ||
      ["DECLINED", "NOT_ATTEMPTED"].includes(order.paymentStatus)) &&
    validSeats(order.items, "seatId", order.matchId)
  );
}

export function saveBooking(userId, booking, host = globalThis) {
  if (!validId(userId)) return;
  try {
    if (booking) host.sessionStorage.setItem(key(userId), JSON.stringify(booking));
    else host.sessionStorage.removeItem(key(userId));
  } catch {
    // Keep the React cart usable and avoid restoring an older entry after a failed write.
    if (booking) {
      try {
        host.sessionStorage.removeItem(key(userId));
      } catch {
        // Storage access itself may be disabled.
      }
    }
  }
}

export function restoreBooking(userId, now = Date.now(), host = globalThis) {
  if (!validId(userId)) return null;
  let booking;
  try {
    booking = JSON.parse(host.sessionStorage.getItem(key(userId)));
  } catch {
    return null;
  }
  if (
    !validId(booking?.matchId) ||
    !validSeats(booking.seats, "id", booking.matchId) ||
    (booking.uncertain !== undefined && typeof booking.uncertain !== "boolean")
  )
    return null;

  const { order, matchId, seats } = booking;
  if (order != null) {
    if (
      !validOrder(order, userId) ||
      order.matchId !== matchId ||
      order.items.length !== seats.length ||
      !order.items.every((item) => seats.some((seat) => seat.id === item.seatId))
    )
      return null;
    // Never extend the payment window from a stale cached deadline.
    booking.expiresAt = orderExpiry(order);
  }
  if (booking.expiresAt !== null) {
    const left = remaining(booking.expiresAt, now);
    // A timeout is not proof a pending submission failed. Restore only for verification.
    if (left === null || (!left && !booking.uncertain)) return null;
  }
  return booking;
}

export function needsReplacement(booking, order) {
  return (
    booking &&
    booking.order?.id !== order.id &&
    (booking.uncertain || remaining(booking.expiresAt) !== 0)
  );
}

export function resumeOrder(booking, order, userId, confirmReplace) {
  if (!validId(userId) || !validOrder(order, userId)) return null;
  const expiresAt = orderExpiry(order);
  if (needsReplacement(booking, order) && !confirmReplace()) return null;
  // The order may have expired while the confirmation was open.
  if (!(remaining(expiresAt) > 0)) return null;
  return {
    matchId: order.matchId,
    seats: order.items.map((item) => ({ ...item, id: item.seatId })),
    order,
    expiresAt,
  };
}
