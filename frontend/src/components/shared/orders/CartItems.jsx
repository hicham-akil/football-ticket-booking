import { listingStyle } from "../../ui/card.js";
import { money } from "../../../utils/formatters.js";
import { Button } from "../../ui/button.jsx";

export function CartItems({ order, seats, active, disabled, onRemove }) {
  return (
    <>
      {(order?.items || seats).map((s) => (
        <div className={listingStyle} key={s.id}>
          <span>
            {s.zoneName} · {s.seatRow}/{s.seatNumber}
          </span>
          <strong>{money(s.price)}</strong>
          {!order && active && (
            <Button secondary disabled={disabled} onClick={() => onRemove(s)}>
              Remove
            </Button>
          )}
        </div>
      ))}
    </>
  );
}
