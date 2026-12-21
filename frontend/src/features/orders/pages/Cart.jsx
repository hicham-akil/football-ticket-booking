import { cardStyle } from "../../../shared/ui/card.jsx";
import React from "react";
import { Link, generatePath } from "react-router-dom";
import { MATCH_DETAILS_ROUTE, MY_ORDERS_ROUTE } from "../../../app/routes/Routes.jsx";
import { money } from "../../../shared/lib/formatters.js";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { Feedback } from "../../../shared/ui/Status.jsx";
import { sumPrices } from "../../../shared/lib/rules.js";
import { CartItems } from "../components/CartItems.jsx";
import { PaymentSection } from "../components/PaymentSection.jsx";
import { Button } from "../../../shared/ui/button.jsx";
import { useCheckout } from "../hooks/useCheckout.js";
import { ReservationTimer } from "../components/ReservationTimer.jsx";
import { CartLinks } from "../components/CartLinks.jsx";

export function Cart() {
  const {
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
  } = useCheckout();

  return (
    <section className={cardStyle}>
      <h1>My cart</h1>
      <Feedback>{notice}</Feedback>
      {booking ? (
        <>
          <ReservationTimer
            secondsLeft={secondsLeft}
            order={order}
            expiresAt={booking.expiresAt}
            onExpire={expire}
          />
          <CartItems
            order={order}
            seats={seats}
            active={active}
            disabled={action.busy || uncertain}
            onRemove={removeSeat}
          />
          <h2>Total: {money(order?.totalAmount ?? sumPrices(seats))}</h2>
          {!order ? (
            <Button
              disabled={!active || action.busy || uncertain}
              onClick={() => action.run(create)}
            >
              Create order
            </Button>
          ) : (
            <PaymentSection
              disabled={!active || action.busy || uncertain}
              onPay={(accepted) => action.run(() => pay(accepted))}
            />
          )}
          {!order && !action.busy && uncertain && (
            <Button onClick={() => action.run(() => recover(booking))}>
              Find my order
            </Button>
          )}
          {!order && !action.busy && secondsLeft === null && (
            <Button secondary onClick={clearUnverified}>
              Clear unverified cart
            </Button>
          )}
          {order && action.busy && <Feedback>Checking order status…</Feedback>}
          {order && !action.busy && (uncertain || secondsLeft === null) && (
            <Button onClick={() => action.run(() => pay())}>Check order status</Button>
          )}
          {uncertain && !action.busy && !notice && (
            <p className="text-legacy-invalid">
              Outcome unknown. Check your order status before trying again.{" "}
              <Link to={MY_ORDERS_ROUTE}>My orders</Link>
            </p>
          )}
          {secondsLeft === 0 && !action.busy && !(order && uncertain) && (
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
              <Button secondary onClick={clearExpired}>
                Clear expired reservation
              </Button>
            </>
          )}
        </>
      ) : (
        <Feedback>No active reservation.</Feedback>
      )}
      <ActionError action={action} />
      <CartLinks />
    </section>
  );
}
