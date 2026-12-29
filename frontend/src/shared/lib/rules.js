export function timestamp(v) {
  if (typeof v === "number") return new Date(v).getTime();
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T|$)/i.test(v)) return NaN;
  // Date.parse can silently roll an impossible day into the next month.
  const day = v.slice(0, 10);
  const midnight = new Date(day);

  if (!Number.isFinite(midnight.getTime()) || !midnight.toISOString().startsWith(day))
    return NaN;
  return Date.parse(/(?:Z|[+-]\d\d:\d\d)$/i.test(v) ? v : v + "Z");
}

export function remaining(expiry, now = Date.now()) {
  const end = timestamp(expiry);
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 1000)) : null;
}

export const before = (date, h = 0, now = Date.now()) =>
  timestamp(date) - now > h * 3600000;

export const priceOK = (p, max) =>
  /^\d+(?:\.\d{1,2})?$/.test(String(p).trim()) &&
  Number(p) > 0 &&
  Number(p) <= Number(max);

export const qrOK = (t) => t.status === "VALID" && !!t.qrToken;

export const bookingOpen = (m, now = Date.now()) =>
  m?.published === true &&
  !m.salesPaused &&
  ["SCHEDULED", "TIMED"].includes(m.status) &&
  before(m.kickoffAt, 0, now);

// Resale can remain available when all primary seats are taken.
export const primaryBookingOpen = (match, now) =>
  bookingOpen(match, now) && match.bookable !== false && match.availableSeats !== 0;

export const seatAvailable = (s, now = Date.now()) =>
  s.status === "AVAILABLE" ||
  (s.status === "LOCKED" && remaining(s.lockExpiresAt, now) === 0);

export function orderExpiry(o) {
  const deadline =
    o?.expiresAt === undefined
      ? timestamp(o?.orderedAt) + 15 * 60000
      : timestamp(o.expiresAt);
  const expiry = new Date(deadline);
  return Number.isFinite(expiry.getTime()) ? expiry.toISOString() : null;
}

export const cents = (v) => Math.round(Number(v) * 100);

export const sumPrices = (seats) =>
  seats.reduce((sum, s) => sum + cents(s.price), 0) / 100;

export function paymentReference() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  if (!globalThis.crypto?.getRandomValues)
    throw new Error("Payment references require a browser with secure randomness.");
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + b.toString(16).padStart(2, "0"),
  ).join("");
}
