import { money } from "../../../shared/lib/formatters.js";
import { Button } from "../../../shared/ui/button.jsx";

export function CartItems({ order, seats, active, disabled, onRemove }) {
  return (
    <div className="divide-y divide-divider rounded-panel border border-divider">
      {(order?.items || seats).map((seat) => (
        <div
          className="flex flex-wrap items-center gap-3 px-4 py-3 text-control"
          key={seat.id}
        >
          <span className="flex-1 font-medium">
            {seat.zoneName} · {seat.seatRow}/{seat.seatNumber}
          </span>
          <strong className="font-bold tabular-nums">{money(seat.price)}</strong>
          {!order && active && (
            <Button
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={() => onRemove(seat)}
            >
              Remove
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
