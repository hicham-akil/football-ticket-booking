import { cardStyle } from "../../components/ui/card.js";
import React, { useState, useEffect, useRef } from "react";
import { Link, generatePath } from "react-router-dom";
import {
  MATCHES_ROUTE,
  MATCH_DETAILS_ROUTE,
  MY_ORDERS_ROUTE,
  MY_TICKETS_ROUTE,
} from "../../routes/Routes.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useBooking } from "../../context/BookingContext.jsx";
import { useNow } from "../../hooks/useNow.js";
import { money } from "../../utils/formatters.js";
import { useAction } from "../../hooks/useAction.js";
import { Countdown } from "../../components/ui/countdown.jsx";
import { ActionError } from "../../components/shared/ActionError.jsx";
import { Feedback } from "../../components/shared/Status.jsx";
import { remaining, orderExpiry, sumPrices } from "../../utils/rules.js";
import { unlockSeats } from "../../utils/services/matchService.js";
import {
  createOrder,
  getOrder,
  orderHistory,
  processOrderPayment,
} from "../../utils/services/orderService.js";
import { createdOrder, matchingOrder } from "../../utils/orderSafety.js";
import { CartItems } from "../../components/shared/orders/CartItems.jsx";
import { PaymentSection } from "../../components/shared/orders/PaymentSection.jsx";
import { buttonStyle, Button } from "../../components/ui/button.jsx";

export function Cart() {
  const { booking, setBooking } = useBooking(),
    now = useNow(),
    a = useAction();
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
      result = await createOrder({
        matchId: booking.matchId,
        seatIds: seats.map((s) => s.id),
      });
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

  return (
    <section className={cardStyle}>
      <h1>My cart</h1>
      <Feedback>{notice}</Feedback>
      {booking ? (
        <>
          {secondsLeft === null ? (
            <p role="status">
              Expiration time unknown.{" "}
              {order
                ? "Check your order status."
                : "We could not confirm how long your seats are held."}
            </p>
          ) : (
            <Countdown
              expiry={booking.expiresAt}
              onExpire={() => {
                setNotice(
                  "Reservation expired. If you placed an order, check your order history.",
                );
              }}
            />
          )}
          <CartItems
            order={order}
            seats={seats}
            active={active}
            disabled={a.busy || uncertain}
            onRemove={(seat) =>
              a.run(async () => {
                await unlockSeats(booking.matchId, [seat.id]);
                const next = seats.filter((x) => x.id !== seat.id);
                setBooking(next.length ? { ...booking, seats: next } : null);
              })
            }
          />
          <h2>Total: {money(order?.totalAmount ?? sumPrices(seats))}</h2>
          {!order ? (
            <Button
              disabled={!active || a.busy || uncertain}
              onClick={() => a.run(create)}
            >
              Create order
            </Button>
          ) : (
            <PaymentSection
              disabled={!active || a.busy || uncertain}
              onPay={(accepted) => a.run(() => pay(accepted))}
            />
          )}
          {!order && !a.busy && uncertain && (
            <Button onClick={() => a.run(() => recover(booking))}>Find my order</Button>
          )}
          {!order && !a.busy && secondsLeft === null && (
            <Button
              secondary
              onClick={() => {
                if (
                  confirm(
                    "Clear this local cart? This does not release server holds or cancel orders.",
                  )
                )
                  setBooking(null);
              }}
            >
              Clear unverified cart
            </Button>
          )}
          {order && a.busy && <Feedback>Checking order status…</Feedback>}
          {order && !a.busy && (uncertain || secondsLeft === null) && (
            <Button onClick={() => a.run(() => pay())}>Check order status</Button>
          )}
          {uncertain && !a.busy && !notice && (
            <p className="text-[#fca5a5]">
              Outcome unknown. Check your order status before trying again.{" "}
              <Link to={MY_ORDERS_ROUTE}>My orders</Link>
            </p>
          )}
          {secondsLeft === 0 && !a.busy && !(order && uncertain) && (
            <>
              {!order && (
                <Link
                  to={generatePath(MATCH_DETAILS_ROUTE, {
                    id: booking.matchId,
                  })}
                >
                  Choose other seats
                </Link>
              )}
              <Button secondary onClick={() => setBooking(null)}>
                Clear expired reservation
              </Button>
            </>
          )}
        </>
      ) : (
        <Feedback>No active reservation.</Feedback>
      )}
      <ActionError action={a} />
      <div className="flex flex-wrap items-center gap-3">
        <Link className={buttonStyle(true)} to={MATCHES_ROUTE}>
          Back to matches
        </Link>
        <Link className={buttonStyle(true)} to={MY_ORDERS_ROUTE}>
          My orders
        </Link>
        <Link className={buttonStyle(true)} to={MY_TICKETS_ROUTE}>
          My tickets
        </Link>
      </div>
    </section>
  );
}
