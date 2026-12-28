import { useState } from "react";
import { useBooking } from "../hooks/BookingContext.jsx";
import { getHolds } from "../api/orderService.js";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { remaining, sumPrices } from "../../../shared/lib/rules.js";
import { seatLabel, money } from "../../../shared/lib/formatters.js";
import { Button } from "../../../shared/ui/button.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { CheckoutMatch } from "./CheckoutMatch.jsx";

export function RecoverHolds() {
  const { setBooking } = useBooking();
  const [holds, setHolds] = useState(null);
  const action = useAction();
  const now = useNow();
  const live = holds?.filter((h) => remaining(h.lockExpiresAt, now) > 0);
  function refresh(held) {
    action.run(async () => {
      const data = await getHolds();
      setHolds(data);
      if (!held) return;
      const fresh = data.find(
        (row) =>
          row.matchId === held.matchId &&
          row.lockExpiresAt === held.lockExpiresAt &&
          remaining(row.lockExpiresAt) > 0 &&
          row.seats.length === held.seats.length &&
          row.seats.every(
            (s, i) => s.id === held.seats[i].id && s.price === held.seats[i].price,
          ),
      );
      if (!fresh)
        throw new Error("This hold changed. Check My orders or select seats again.");
      setBooking(
        { matchId: fresh.matchId, seats: fresh.seats, expiresAt: fresh.lockExpiresAt },
        null,
      );
    });
  }
  return (
    <section className="grid justify-items-center gap-3">
      <Button variant="outline" disabled={action.busy} onClick={() => refresh()}>
        {action.busy ? "Checking holds..." : "Find seats held in another tab"}
      </Button>
      <ActionError action={action} />
      {live?.length === 0 && (
        <p role="status">
          No unconfirmed seat holds. Check My orders for pending payments.
        </p>
      )}
      {live?.map((held) => (
        <div
          key={held.seats[0].id}
          className="grid gap-2 rounded-panel border border-divider p-4"
        >
          <CheckoutMatch matchId={held.matchId} />
          <p>{held.seats.map(seatLabel).join(", ")}</p>
          <Button disabled={action.busy} onClick={() => refresh(held)}>
            Restore to cart for {money(sumPrices(held.seats))}
          </Button>
        </div>
      ))}
    </section>
  );
}
