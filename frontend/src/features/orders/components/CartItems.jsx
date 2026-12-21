import { listingStyle } from "../../../shared/ui/card.jsx";
import { money } from "../../../shared/lib/formatters.js";
import { Button } from "../../../shared/ui/button.jsx";

export function CartItems({ order, seats, active, disabled, onRemove }) {
  return (
    <>
      {(order?.items || seats).map((seat) => (
        <div className={listingStyle} key={seat.id}>
          <span>
            {seat.zoneName} · {seat.seatRow}/{seat.seatNumber}
          </span>
          <strong>{money(seat.price)}</strong>
          {!order && active && (
            <Button secondary disabled={disabled} onClick={() => onRemove(seat)}>
              Remove
            </Button>
          )}
        </div>
      ))}
    </>
  );
}
