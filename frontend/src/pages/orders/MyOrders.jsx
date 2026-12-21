import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CART_ROUTE } from "../../routes/Routes.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useBooking } from "../../context/BookingContext.jsx";
import { list } from "../../utils/services.js";
import { useData } from "../../hooks/useData.js";
import { useNow } from "../../hooks/useNow.js";
import { Feedback, Status } from "../../components/shared/Status.jsx";
import { useAction } from "../../hooks/useAction.js";
import { Pagination } from "../../components/ui/pagination.jsx";
import { ActionError } from "../../components/shared/ActionError.jsx";
import { resumeOrder } from "../../utils/bookingState.js";
import { verifyCancellation } from "../../utils/orderSafety.js";
import {
  ordersPath,
  cancelOrder,
  getOrder,
  ownedTickets,
} from "../../utils/services/orderService.js";
import { OrderFilters } from "../../components/shared/orders/OrderFilters.jsx";
import { OrderCard } from "../../components/shared/orders/OrderCard.jsx";

export function MyOrders() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState(""),
    [payment, setPayment] = useState("");
  const s = useData(ordersPath(page, filter, payment), { poll: 10000 });
  const a = useAction();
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
        state={s}
        subject="orders"
        showStale
        empty={
          filter || payment ? "No orders match these filters." : "You have no orders yet."
        }
      />
      <ActionError action={a} />
      <Feedback tone="success">{notice}</Feedback>
      {list(s.data ?? s.stale).map((o) => (
        <OrderCard
          key={o.id}
          order={o}
          now={now}
          busy={a.busy || !s.data}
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
          onCheck={s.refresh}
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
            a.run(async () => {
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
              } finally {
                s.refresh();
              }
            });
          }}
        />
      ))}
      <Pagination data={s.data} page={page} setPage={setPage} />
    </>
  );
}
