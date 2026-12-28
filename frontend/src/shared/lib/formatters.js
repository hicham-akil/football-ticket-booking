import { timestamp } from "./rules.js";

const dirhams = new Intl.NumberFormat("en-MA", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money(value) {
  const amount = typeof value === "string" ? value.trim() : value;
  if (typeof amount === "string" && !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(amount))
    return "—";
  if (typeof amount !== "string" && !Number.isFinite(amount)) return "—";
  return Number.isFinite(Number(amount)) ? dirhams.format(amount) + " DH" : "—";
}

const calendar = { day: "numeric", month: "short", year: "numeric" };
const calendarDate = new Intl.DateTimeFormat("en-GB", { ...calendar, timeZone: "UTC" });
const localDateTime = new Intl.DateTimeFormat("en-GB", {
  ...calendar,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function date(value) {
  const instant = timestamp(value);
  if (!Number.isFinite(instant)) return "Date to be confirmed";
  // Calendar days have no local time. Only event timestamps shift with the viewer's zone.
  const formatter =
    typeof value === "string" && value.length === 10 ? calendarDate : localDateTime;
  return formatter.format(instant);
}

const zone = new Intl.DateTimeFormat("en-GB", { timeZoneName: "shortOffset" });
export function kickoff(value) {
  const instant = timestamp(value);
  if (
    !Number.isFinite(instant) ||
    (String(value).length === 10 && typeof value === "string")
  )
    return date(value);
  const offset = zone
    .formatToParts(instant)
    .find((part) => part.type === "timeZoneName").value;
  return date(value) + " " + offset.replace("GMT", "UTC");
}

const labels = {
  ADMIN: "Administrator",
  MANAGEMENT: "Management",
  SUPPORTER: "Supporter",
  SCHEDULED: "Scheduled",
  TIMED: "Kickoff time set",
  IN_PLAY: "In play",
  PAUSED: "Paused",
  EXTRA_TIME: "Extra time",
  PENALTY_SHOOTOUT: "Penalty shootout",
  FINISHED: "Finished",
  SUSPENDED: "Suspended",
  POSTPONED: "Postponed",
  CANCELLED: "Cancelled",
  AWARDED: "Awarded",
  PENDING: "Pending",
  EXPIRED: "Expired",
  PAID: "Paid",
  NOT_ATTEMPTED: "Not attempted",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  REFUNDED: "Refunded",
  VALID: "Valid",
  FOR_SALE: "For sale",
  USED: "Used",
  ACTIVE: "Active",
  RESERVED: "Reserved",
  SOLD: "Sold",
  WITHDRAWN: "Withdrawn",
  AVAILABLE: "Available",
  LOCKED: "Held",
};

export function enumLabel(value) {
  return typeof value === "string" && Object.hasOwn(labels, value)
    ? labels[value]
    : "Unknown";
}

export function seatLabel(seat) {
  return (
    [
      seat.zoneName,
      seat.seatRow != null && "Row " + seat.seatRow,
      seat.seatNumber != null && "Seat " + seat.seatNumber,
    ]
      .filter(Boolean)
      .join(" · ") || "Seat details unavailable"
  );
}

export const matchName = (m) =>
  [m?.homeTeamName, m?.awayTeamName].filter(Boolean).join(" — ") || "Match";
