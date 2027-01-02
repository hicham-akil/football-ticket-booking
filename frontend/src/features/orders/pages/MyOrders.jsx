import { useConfirmation } from "../../../shared/ui/modal.jsx";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CART_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useBooking } from "../hooks/BookingContext.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { resumeOrder, needsReplacement } from "../model/bookingState.js";
import { verifyCancellation } from "../model/orderSafety.js";
import { ordersPath, cancelOrder, getOrder, ownedTickets } from "../api/orderService.js";
import { OrderFilters } from "../components/OrderFilters.jsx";
import { ResaleOrders } from "../../resale/components/ResaleOrders.jsx";
import { Button } from "../../../shared/ui/button.jsx";
import { OrderCard } from "../components/OrderCard.jsx";

export function MyOrders() {
  const { user } = useAuth();
  const [ask, confirmation] = useConfirmation();
  const navigate = useNavigate();
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState(""),
    [payment, setPayment] = useState("");
  const [resale, setResale] = useState(false);
  const ordersState = useData(resale ? null : ordersPath(page, filter, payment), {
    poll: 10000,
  });
  const action = useAction();
  const flash = useFlash();
  const { booking, setBooking } = useBooking();
  const now = useNow();

  return (
    <>
      {confirmation}
      <h1>My orders</h1>
      <div className="mb-5 flex flex-wrap gap-2">
        <Button
          variant={resale ? "outline" : "primary"}
          aria-pressed={!resale}
          onClick={() => setResale(false)}
        >
          Official orders
        </Button>
        <Button
          variant={resale ? "primary" : "outline"}
          aria-pressed={resale}
          onClick={() => setResale(true)}
        >
          Resale purchases
        </Button>
      </div>
      {resale ? (
        <ResaleOrders user={user} now={now} />
      ) : (
        <>
          <OrderFilters
            filter={filter}
            setFilter={setFilter}
            payment={payment}
            setPayment={setPayment}
            setPage={setPage}
          />
          <Status
            state={ordersState}
            layout="grid"
            subject="orders"
            showStale
            empty={
              filter || payment
                ? "No orders match these filters."
                : "You have no orders yet."
            }
          />
          <ActionError action={action} />

          <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list(ordersState.data ?? ordersState.stale).map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                now={now}
                busy={action.busy || !ordersState.data}
                onResume={async () => {
                  if (
                    needsReplacement(booking, o) &&
                    !(await ask(
                      "Replace your current cart?",
                      "This will not release seats or cancel orders. Seats without an order will no longer be accessible from the cart.",
                      "Replace cart",
                      true,
                    ))
                  )
                    return;
                  action.run(async () => {
                    try {
                      const fresh = await getOrder(o.id);
                      const next =
                        fresh?.id === o.id &&
                        fresh.userId === user.id &&
                        fresh.matchId === o.matchId &&
                        resumeOrder(booking, fresh, user.id, () => true);
                      if (!next) {
                        if (
                          fresh?.id === o.id &&
                          fresh.userId === user.id &&
                          booking?.order?.id === o.id &&
                          ["PAID", "CANCELLED", "EXPIRED"].includes(fresh.status)
                        )
                          setBooking(null, booking);
                        throw new Error(
                          "This order can no longer be resumed. Check its latest status.",
                        );
                      }
                      if (setBooking(next, booking)) navigate(CART_ROUTE);
                    } finally {
                      ordersState.refresh();
                    }
                  });
                }}
                onCheck={ordersState.refresh}
                onCancel={async () => {
                  const paid = o.status === "PAID";
                  if (
                    !(await ask(
                      "Cancel order #" + o.id + "?",
                      paid
                        ? "Cancel order #" +
                            o.id +
                            ", invalidate all its tickets and issue a simulated refund?"
                        : "Cancel pending order #" + o.id + " and release the seats?",
                      "Cancel order",
                      true,
                    ))
                  )
                    return;
                  action.run(async () => {
                    try {
                      const tickets = paid ? await ownedTickets(o.matchId) : [];
                      const current = await getOrder(o.id);
                      verifyCancellation(o, current, user.id, tickets);
                      const result = await cancelOrder(o.id);
                      if (
                        result?.id !== o.id ||
                        result.status !== "CANCELLED" ||
                        (paid && result.paymentStatus !== "REFUNDED")
                      )
                        throw new Error(
                          "Cancellation unconfirmed. Check your order status.",
                        );
                      if (booking?.order?.id === o.id) setBooking(null);
                      flash.success(
                        paid
                          ? "Order cancelled. Your simulated refund is complete."
                          : "Your order has been cancelled.",
                      );
                    } finally {
                      ordersState.refresh();
                    }
                  });
                }}
              />
            ))}
          </div>
          <PaginationBar data={ordersState.data} page={page} setPage={setPage} />
        </>
      )}
    </>
  );
}
