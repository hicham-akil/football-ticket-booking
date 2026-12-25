import { Card } from "../../../shared/ui/card.jsx";
import { Steps } from "../../../shared/ui/Steps.jsx";
import { SummaryCard } from "../../../shared/ui/SummaryCard.jsx";
import { Link, generatePath } from "react-router-dom";
import { MATCH_DETAILS_ROUTE, MY_ORDERS_ROUTE } from "../../../app/routes/Routes.jsx";
import { money } from "../../../shared/lib/formatters.js";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { EmptyState, Feedback } from "../../../shared/ui/Status.jsx";
import { sumPrices } from "../../../shared/lib/rules.js";
import { CartItems } from "../components/CartItems.jsx";
import { PaymentSection } from "../components/PaymentSection.jsx";
import { Button, buttonVariants } from "../../../shared/ui/button.jsx";
import { useCheckout } from "../hooks/useCheckout.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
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
  const flash = useFlash();

  return (
    <section>
      <h1>My cart</h1>
      <Steps current={order ? 2 : 1} />
      <Feedback>{notice}</Feedback>
      {booking ? (
        <div className="grid items-start gap-5 min-[1051px]:grid-cols-[minmax(0,1fr)_var(--container-detail)]">
          <Card className="grid gap-4">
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
              onRemove={(seat) => {
                removeSeat(seat);
                flash.info("Seat removed from cart.");
              }}
            />
            {uncertain && !action.busy && !notice && (
              <p className="text-meta text-danger">
                Outcome unknown. Check your order status before trying again.{" "}
                <Link className="underline" to={MY_ORDERS_ROUTE}>
                  My orders
                </Link>
              </p>
            )}
            {secondsLeft === 0 && !action.busy && !(order && uncertain) && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {!order && (
                  <Link
                    className={buttonVariants({ variant: "outline" })}
                    to={generatePath(MATCH_DETAILS_ROUTE, {
                      id: booking.matchId,
                    })}
                  >
                    Choose other seats
                  </Link>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    clearExpired();
                    flash.info("Expired reservation cleared.");
                  }}
                >
                  Clear expired reservation
                </Button>
              </div>
            )}
          </Card>

          <SummaryCard>
            <h2 className="m-0 grid gap-1">
              <span className="text-legend font-medium tracking-normal text-on-dark">
                Total
              </span>
              <span className="text-page font-extrabold tracking-price tabular-nums">
                {money(order?.totalAmount ?? sumPrices(seats))}
              </span>
            </h2>
            {!order ? (
              <Button
                variant="inverse"
                className="w-full"
                disabled={!active || action.busy || uncertain}
                onClick={() =>
                  action.run(async () => {
                    await create();
                    flash.success("Order created. Complete payment before expiry.");
                  })
                }
              >
                Create order
              </Button>
            ) : (
              <PaymentSection
                disabled={!active || action.busy || uncertain}
                onPay={(accepted) =>
                  action.run(async () => {
                    await pay(accepted);
                    if (accepted) flash.success("Payment approved! Tickets issued.");
                    else flash.error("Payment was declined.");
                  })
                }
              />
            )}
            {!order && !action.busy && uncertain && (
              <Button
                variant="inverse"
                className="w-full"
                onClick={() => action.run(() => recover(booking))}
              >
                Find my order
              </Button>
            )}
            {!order && !action.busy && secondsLeft === null && (
              <Button
                variant="outline"
                className="w-full border-white/25 text-canvas hover:bg-white/10 hover:text-canvas"
                onClick={() => {
                  clearUnverified();
                  flash.info("Unverified cart cleared.");
                }}
              >
                Clear unverified cart
              </Button>
            )}
            {order && action.busy && (
              <p role="status" className="text-meta text-on-dark">
                Checking order status…
              </p>
            )}
            {order && !action.busy && (uncertain || secondsLeft === null) && (
              <Button
                variant="inverse"
                className="w-full"
                onClick={() => action.run(() => pay())}
              >
                Check order status
              </Button>
            )}
          </SummaryCard>
        </div>
      ) : (
        <EmptyState>No active reservation.</EmptyState>
      )}
      <ActionError action={action} />
      <div className="mt-6">
        <CartLinks />
      </div>
    </section>
  );
}
