import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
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
  orderByRequest,
  orderKey,
  processOrderPayment,
} from "../api/orderService.js";
import { createdOrder, belongsToBooking } from "../model/orderSafety.js";

export function useCheckout() {
  const { booking, setBooking } = useBooking(),
    now = useNow(),
    action = useAction();
  const { user } = useAuth();
  const flash = useFlash();
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const uncertain = booking?.uncertain;
  const [receipt, setReceipt] = useState(null);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState("warning");
  const secondsLeft = remaining(booking?.expiresAt, now);
  const active = secondsLeft > 0;
  const seats = booking?.seats || [];
  const order = booking?.order;

  async function adopt(o, expected) {
    if (
      belongsToBooking(o, expected, user.id) &&
      (o.status === "EXPIRED" ||
        o.status === "CANCELLED" ||
        (o.status === "PAID" && o.paymentStatus === "ACCEPTED"))
    ) {
      if (setBooking(null, expected) && mounted.current) {
        if (o.status === "PAID") setReceipt(o);
        else if (o.status === "EXPIRED") flash.warning("The payment window has closed.");
        else flash.info("Order cancelled.");
      }
      return;
    }
    if (!createdOrder(o, expected, user.id))
      throw new Error("Order unconfirmed. Review My orders before continuing.");
    if (!orderExpiry(o)) {
      // Database-generated timestamps may only appear on a subsequent read.
      const fresh = await getOrder(o.id).catch(() => null);
      if (fresh?.id === o.id && createdOrder(fresh, expected, user.id)) o = fresh;
    }
    const expiresAt = orderExpiry(o);
    if (
      setBooking({ ...expected, order: o, expiresAt, uncertain: !expiresAt }, expected)
    ) {
      if (expiresAt) flash.success("Order confirmed. Check the payment deadline.");
      else setNotice("Check your order status.");
    }
  }

  async function recover(expected) {
    const key = orderKey(
      expected.matchId,
      expected.expiresAt,
      expected.seats.map((s) => s.id),
    );
    try {
      await adopt(await orderByRequest(key), expected);
    } catch (error) {
      if (error.response?.status === 404)
        throw new Error(
          "Order not found yet. Check again before placing another order.",
          { cause: error },
        );
      throw error;
    }
  }

  async function create(held = booking) {
    if (!(remaining(held.expiresAt) > 0) || held.uncertain) return;
    setNotice("");
    const attempt = { ...held, uncertain: true, attemptedAt: Date.now() };
    if (!setBooking(attempt, held)) return;
    let result;
    try {
      result = await createOrder(
        { matchId: held.matchId, seatIds: held.seats.map((seat) => seat.id) },
        held.expiresAt,
      );
    } catch (error) {
      const code = error.response?.status;
      if (code >= 400 && code < 500 && code !== 408) {
        setBooking(held, attempt);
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

    setNoticeTone(
      result.outcome === "declined"
        ? "error"
        : result.outcome === "pending"
          ? "info"
          : "warning",
    );
    if (result.outcome === "expired" && !result.order) {
      if (setBooking(null, attempt)) flash.warning("The payment window has closed.");
      return;
    }
    if (result.outcome === "paid" || result.outcome === "cancelled") {
      if (!setBooking(null, attempt)) return;
      if (result.outcome === "paid") {
        setReceipt(result.receipt);
        flash.success("Payment confirmed. Your tickets are ready.");
      } else flash.info("Order cancelled.");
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
    setNoticeTone("warning");
    if (uncertain) {
      setNotice(
        "The timer ended before confirmation. Check your order status before trying again.",
      );
      return;
    }
    setNotice(
      order
        ? "The payment deadline has passed. Check My orders."
        : "Reservation expired. If you placed an order, check your order history.",
    );
  };
  const clearUnverified = () => setBooking(null);
  const clearExpired = () => setBooking(null);
  return {
    booking,
    receipt,
    secondsLeft,
    order,
    seats,
    active,
    uncertain,
    notice,
    noticeTone,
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
