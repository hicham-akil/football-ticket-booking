import { cardStyle } from "../../../shared/ui/card.jsx";
import { money, date, enumLabel, matchName } from "../../../shared/lib/formatters.js";
import { remaining, orderExpiry } from "../../../shared/lib/rules.js";
import { Button } from "../../../shared/ui/button.jsx";

import { canCancel } from "../model/orderSafety.js";

export function OrderCard({ order, now, busy, onResume, onCancel, onCheck }) {
  return (
    <article className={cardStyle}>
      <h3>
        {matchName(order)} · #{order.id}
      </h3>
      <p>
        {date(order.orderedAt)} · {enumLabel(order.status)} ·{" "}
        {enumLabel(order.paymentStatus)} · {money(order.totalAmount)}
      </p>
      {order.items?.map((i) => (
        <p key={i.id}>
          {i.zoneName} · {i.seatRow}/{i.seatNumber} · {money(i.price)}
        </p>
      ))}
      {order.status === "PENDING" && remaining(orderExpiry(order), now) > 0 && (
        <Button disabled={busy} onClick={onResume}>
          Resume order
        </Button>
      )}
      {order.status === "PENDING" && !(remaining(orderExpiry(order), now) > 0) && (
        <Button disabled={busy} secondary onClick={onCheck}>
          Check order status
        </Button>
      )}
      {canCancel(order, now) && (
        <Button disabled={busy} secondary onClick={onCancel}>
          Cancel
        </Button>
      )}
    </article>
  );
}
