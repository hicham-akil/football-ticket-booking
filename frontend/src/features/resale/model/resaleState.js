import { before, remaining } from "../../../shared/lib/rules.js";

// Expiry disables payment. Only the server can release the listing for sale again.
export function resaleState(listing, id, user, now = Date.now()) {
  const eligible =
    listing?.id === Number(id) &&
    user?.role === "SUPPORTER" &&
    Number.isInteger(user.id) &&
    listing.isSeller === false;
  const buyer = eligible && listing.isBuyer === true;

  return {
    canReserve:
      eligible &&
      listing.status === "ACTIVE" &&
      listing.isBuyer === false &&
      listing.canReserve === true &&
      before(listing.kickoffAt, 0, now),
    canPay:
      buyer &&
      (listing.kickoffAt == null || before(listing.kickoffAt, 0, now)) &&
      listing.canPay === true &&
      listing.status === "RESERVED" &&
      ["NOT_ATTEMPTED", "DECLINED"].includes(listing.paymentStatus) &&
      remaining(listing.reservedUntil, now) > 0,
    purchased: buyer && listing.status === "SOLD" && listing.paymentStatus === "ACCEPTED",
  };
}
