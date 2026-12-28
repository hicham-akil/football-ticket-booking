import { before, orderExpiry, remaining, timestamp } from "../../../shared/lib/rules.js";

function matchesSeats(items, seats) {
  if (!Array.isArray(items) || !items.length || items.length !== seats.length)
    return false;
  const ids = new Set(seats.map((s) => s.id));
  return (
    ids.size === seats.length &&
    items.every(
      (item) =>
        Number.isInteger(item?.seatId) && item.seatId > 0 && ids.delete(item.seatId),
    )
  );
}

export function displayStatus(order, now = Date.now()) {
  if (order.paymentStatus === "REFUNDED") return "REFUNDED";
  if (order.status === "PENDING") {
    if (order.paymentStatus === "ACCEPTED") return "ACCEPTED";
    if (remaining(orderExpiry(order), now) === 0) return "EXPIRED";
  }
  return order.status;
}

export function canCancel(order, now = Date.now()) {
  if (order.status === "PENDING")
    return (
      displayStatus(order, now) === "PENDING" && remaining(orderExpiry(order), now) > 0
    );
  return order.status === "PAID" && before(order.kickoffAt, 0, now);
}

// /tickets/me is owner-scoped. Check every seat, including tickets on later pages.
export function verifyCancellation(original, current, userId, tickets, now = Date.now()) {
  if (
    !current ||
    current.userId !== userId ||
    current.id !== original.id ||
    current.matchId !== original.matchId ||
    current.status !== original.status ||
    !canCancel(current, now) ||
    !Array.isArray(current.items) ||
    !current.items.length
  ) {
    throw new Error("The order has changed or expired. Refresh your orders.");
  }
  if (current.status === "PENDING") {
    if (remaining(orderExpiry(current), now) <= 5)
      throw new Error("This order is expiring. Refresh your orders shortly.");
    return;
  }
  const owned = tickets.filter((t) => t.orderId === current.id);
  if (
    !owned.every((t) => t.status === "VALID" && t.matchId === current.matchId) ||
    !matchesSeats(
      current.items,
      owned.map((t) => ({ id: t.seatId })),
    )
  ) {
    throw new Error(
      "Cancellation requires every ticket to be valid and still in your account.",
    );
  }
}

export function belongsToBooking(o, booking, userId) {
  return (
    Number.isInteger(o?.id) &&
    o.id > 0 &&
    o.userId === userId &&
    o.matchId === booking.matchId &&
    matchesSeats(o.items, booking.seats)
  );
}

export function createdOrder(o, booking, userId) {
  return (
    belongsToBooking(o, booking, userId) &&
    o.status === "PENDING" &&
    ["DECLINED", "NOT_ATTEMPTED"].includes(o.paymentStatus)
  );
}

export function matchingOrder(orders, booking, userId) {
  const candidates = orders.filter(
    (o) =>
      o?.userId === userId &&
      o.matchId === booking.matchId &&
      matchesSeats(o.items, booking.seats) &&
      timestamp(o.orderedAt) >= booking.attemptedAt - 1000,
  );
  return candidates.length === 1 ? candidates[0] : null;
}
