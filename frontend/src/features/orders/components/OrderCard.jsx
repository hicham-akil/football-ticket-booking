import { Card } from "../../../shared/ui/card.jsx";
import { StatusBadge } from "../../../shared/ui/badge.jsx";
import { TeamCrest } from "../../../shared/ui/TeamCrest.jsx";
import { money, date } from "../../../shared/lib/formatters.js";
import { remaining, orderExpiry } from "../../../shared/lib/rules.js";
import { Button } from "../../../shared/ui/button.jsx";
import { canCancel } from "../model/orderSafety.js";

export function OrderCard({ order, now, busy, onResume, onCancel, onCheck }) {
  const resumable = order.status === "PENDING" && remaining(orderExpiry(order), now) > 0;
  const checkable = order.status === "PENDING" && !resumable;
  const cancellable = canCancel(order, now);
  const seats = order.items
    ?.map((i) => `${i.zoneName} ${i.seatRow}${i.seatNumber}`)
    .join(" · ");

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
        <StatusBadge status={order.status} />
        {order.status === "CANCELLED" && order.paymentStatus === "DECLINED" && (
          <StatusBadge status={order.paymentStatus} />
        )}
      </div>

      <strong className="text-price font-extrabold tracking-price tabular-nums">
        {money(order.totalAmount)}
      </strong>

      <div className="grid gap-0.5 text-legend text-muted-foreground">
        <span>{date(order.orderedAt)}</span>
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
