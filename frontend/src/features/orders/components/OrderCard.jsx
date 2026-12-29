import { Card } from "../../../shared/ui/card.jsx";
import { StatusBadge } from "../../../shared/ui/badge.jsx";
import { TeamCrest } from "../../../shared/ui/TeamCrest.jsx";
import { money, date, kickoff, seatLabel } from "../../../shared/lib/formatters.js";
import { remaining, orderExpiry } from "../../../shared/lib/rules.js";
import { Button } from "../../../shared/ui/button.jsx";
import { canCancel, displayStatus } from "../model/orderSafety.js";

export function OrderCard({ order, now, busy, onResume, onCancel, onCheck }) {
  const status = displayStatus(order, now);
  const resumable =
    !busy && status === "PENDING" && remaining(orderExpiry(order), now) > 0;
  const checkable = !busy && status === "PENDING" && !resumable;
  const cancellable = canCancel(order, now);
  const seats = order.items?.map(seatLabel).join(" · ");

  return (
    <Card
      as="article"
      className="flex h-full flex-col items-center gap-3 p-5 text-center"
    >
      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-start gap-2">
        <div className="grid justify-items-center gap-1.5">
          <TeamCrest src={order.homeTeamCrestUrl} name={order.homeTeamName} />
          <span className="text-meta font-semibold leading-tight [overflow-wrap:anywhere]">
            {order.homeTeamName}
          </span>
        </div>
        <span className="pt-2 text-legend font-medium text-ink-soft">VS</span>
        <div className="grid justify-items-center gap-1.5">
          <TeamCrest src={order.awayTeamCrestUrl} name={order.awayTeamName} />
          <span className="text-meta font-semibold leading-tight [overflow-wrap:anywhere]">
            {order.awayTeamName}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <StatusBadge status={status} />
        {status === "PENDING" && order.paymentStatus === "DECLINED" && (
          <StatusBadge status={order.paymentStatus} />
        )}
      </div>

      <strong className="text-price font-extrabold tracking-price tabular-nums">
        {money(order.totalAmount)}
      </strong>
      {order.refundAmount != null && (
        <p className="text-meta text-success">
          Simulated refund: {money(order.refundAmount)}
        </p>
      )}

      <div className="grid gap-0.5 text-legend text-muted-foreground">
        <span>Order #{order.id}</span>
        {order.orderedAt && <span>Ordered {date(order.orderedAt)}</span>}
        {status === "PENDING" && orderExpiry(order) && (
          <span className="text-warning font-semibold">
            Pay by {date(orderExpiry(order))}
          </span>
        )}
        {status === "EXPIRED" && (
          <span>The payment window closed. Choose seats again to book.</span>
        )}
        <span>Kickoff {kickoff(order.kickoffAt)}</span>
        {seats && <span>{seats}</span>}
      </div>

      {(resumable || checkable || cancellable) && (
        <div className="mt-auto grid w-full gap-2 pt-2">
          {resumable && (
            <Button className="w-full" disabled={busy} onClick={onResume}>
              Resume order
            </Button>
          )}
          {checkable && (
            <Button
              className="w-full"
              disabled={busy}
              variant="outline"
              onClick={onCheck}
            >
              Check order status
            </Button>
          )}
          {cancellable && (
            <Button
              className="w-full"
              disabled={busy}
              variant="outline"
              onClick={onCancel}
            >
              Cancel
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
