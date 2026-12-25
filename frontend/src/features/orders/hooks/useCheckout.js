import { useState, useEffect, useRef } from "react";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useBooking } from "../hooks/BookingContext.jsx";
import { useNow } from "../../../shared/hooks/useNow.js";
import { useAction } from "../../../shared/hooks/useAction.js";
import { remaining, orderExpiry } from "../../../shared/lib/rules.js";
import { unlockSeats } from "../../matches/api/matchService.js";
import {
  createOrder,
  getOrder,
  orderHistory,
  processOrderPayment,
} from "../api/orderService.js";
import { createdOrder, matchingOrder } from "../model/orderSafety.js";

export function useCheckout() {
  const { booking, setBooking } = useBooking(),
    now = useNow(),
    action = useAction();
  const { user } = useAuth();
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const uncertain = booking?.uncertain;
  const [notice, setNotice] = useState("");
  const secondsLeft = remaining(booking?.expiresAt, now);
  const active = secondsLeft > 0;
  const seats = booking?.seats || [];
  const order = booking?.order;

  async function adopt(o, expected) {
    if (!createdOrder(o, expected, user.id))
      throw new Error("Order unconfirmed. Review My orders before continuing.");
    if (!orderExpiry(o)) {
      // Database-generated timestamps may only appear on a subsequent read.
      const fresh = await getOrder(o.id).catch(() => null);
      if (fresh?.id === o.id && createdOrder(fresh, expected, user.id)) o = fresh;
    }
    const expiresAt = orderExpiry(o);
    if (setBooking({ ...expected, order: o, expiresAt, uncertain: !expiresAt }, expected))
      setNotice(
        expiresAt
          ? "Order confirmed. Check the payment deadline."
          : "Check your order status.",
      );
  }

  async function recover(expected) {
    const match = matchingOrder(await orderHistory(), expected, user.id);
    if (!match)
      throw new Error("No unique order found. Review My orders before continuing.");
    await adopt(match, expected);
  }

  async function create() {
    if (!(remaining(booking.expiresAt) > 0) || uncertain) return;
    setNotice("");
    const attempt = { ...booking, uncertain: true, attemptedAt: Date.now() };
    if (!setBooking(attempt)) return;
    let result;
    try {
      result = await createOrder(
        { matchId: booking.matchId, seatIds: seats.map((seat) => seat.id) },
        booking.expiresAt,
      );
    } catch (error) {
      const code = error.response?.status;
      if (code >= 400 && code < 500 && code !== 408) {
        setBooking(booking, attempt);
        throw error;
      }
      return recover(attempt);
    }
    await adopt(result, attempt);
  }

  async function pay(accepted) {
    setNotice("");
    // A reload during payment must return to verification, not another submission.
    const attempt = { ...booking, uncertain: true };
    if (!setBooking(attempt)) return;
    const result = await processOrderPayment({
      booking,
      userId: user.id,
      accepted,
      isCurrent: () => mounted.current,
    });
    if (!mounted.current) return;

    if (result.outcome === "paid" || result.outcome === "cancelled") {
      setBooking(null, attempt);
      setNotice(
        result.outcome === "paid"
          ? "Payment confirmed. Your tickets are ready."
          : "Order cancelled.",
      );
    } else if (result.order) {
      setBooking(
        {
          ...booking,
          order: result.order,
          expiresAt: result.expiresAt,
          uncertain: false,
        },
        attempt,
      );
      const notices = {
        pending: "Order pending. You can try again before it expires.",
        declined: "Payment declined. You can try again before the order expires.",
        expired: "The payment window has closed.",
      };
      setNotice(notices[result.outcome]);
    } else if (result.outcome === "conflict") {
      setNotice(
        "Payment blocked. The server reported a conflict. Check My orders before continuing.",
      );
    } else {
      setNotice("Payment unconfirmed. Check your order status.");
    }
  }

  const removeSeat = (seat) =>
    action.run(async () => {
      await unlockSeats(booking.matchId, [seat.id]);
      const next = seats.filter((x) => x.id !== seat.id);
      setBooking(next.length ? { ...booking, seats: next } : null);
    });
  const expire = () => {
    setNotice("Reservation expired. If you placed an order, check your order history.");
  };
  const clearUnverified = () => {
    if (
      confirm(
        "Clear this local cart? This does not release server holds or cancel orders.",
      )
    )
      setBooking(null);
  };
  const clearExpired = () => setBooking(null);
  return {
    booking,
    secondsLeft,
    order,
    seats,
    active,
    uncertain,
    notice,
    action,
    removeSeat,
    expire,
    clearUnverified,
    clearExpired,
    create,
    pay,
    recover,
  };
}
