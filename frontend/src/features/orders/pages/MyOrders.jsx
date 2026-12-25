import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CART_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useBooking } from "../hooks/BookingContext.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { resumeOrder } from "../model/bookingState.js";
import { verifyCancellation } from "../model/orderSafety.js";
import { ordersPath, cancelOrder, getOrder, ownedTickets } from "../api/orderService.js";
import { OrderFilters } from "../components/OrderFilters.jsx";
import { OrderCard } from "../components/OrderCard.jsx";

export function MyOrders() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState(""),
    [payment, setPayment] = useState("");
  const ordersState = useData(ordersPath(page, filter, payment), { poll: 10000 });
  const action = useAction();
  const flash = useFlash();
  const { booking, setBooking } = useBooking();
  const now = useNow();
  const [notice, setNotice] = useState("");
  return (
    <>
      <h1>My orders</h1>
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
          filter || payment ? "No orders match these filters." : "You have no orders yet."
        }
      />
      <ActionError action={action} />
      <Feedback tone="success">{notice}</Feedback>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list(ordersState.data ?? ordersState.stale).map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            now={now}
            busy={action.busy || !ordersState.data}
            onResume={() => {
              const next = resumeOrder(booking, o, user.id, () =>
                confirm(
                  "Replace your current cart? This will not release seats or cancel orders. Seats without an order will no longer be accessible from the cart.",
                ),
              );
              if (!next) return;
              if (!setBooking(next)) return;
              navigate(CART_ROUTE);
            }}
            onCheck={ordersState.refresh}
            onCancel={() => {
              const paid = o.status === "PAID";
              if (
                !confirm(
                  paid
                    ? "Cancel order #" +
                        o.id +
                        ", invalidate all its tickets and request a refund?"
                    : "Cancel pending order #" + o.id + " and release the seats?",
                )
              )
                return;
              action.run(async () => {
                setNotice("");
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
                    throw new Error("Cancellation unconfirmed. Check your order status.");
                  if (booking?.order?.id === o.id) setBooking(null);
                  setNotice(paid ? "Order cancelled and refunded." : "Order cancelled.");
                  flash.success(
                    paid
                      ? "Your order has been cancelled and refunded."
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
  );
}
