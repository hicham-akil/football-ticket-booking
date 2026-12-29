import { before } from "../../../shared/lib/rules.js";

export function validTicketId(id) {
  return Number.isInteger(id) && id > 0 && id <= 2147483647;
}

// The API uses a positive Java Integer. Never guess between repeated URL values.
export function resaleTicketId(values) {
  if (values.length !== 1 || !/^[1-9][0-9]*$/.test(values[0])) return null;
  const id = Number(values[0]);
  return validTicketId(id) ? id : null;
}

export function resaleLimit(ticket) {
  const face = ticket?.originalPrice;
  const paid = ticket?.pricePaid ?? face;
  return Number.isFinite(face) && Number.isFinite(paid) ? Math.min(face, paid) : 0;
}

export function canResellTicket(ticket, id, now = Date.now()) {
  return (
    validTicketId(id) &&
    ticket?.id === id &&
    ticket.status === "VALID" &&
    ticket.resaleOpen !== false &&
    resaleLimit(ticket) > 0 &&
    before(ticket.kickoffAt, 0, now)
  );
}
