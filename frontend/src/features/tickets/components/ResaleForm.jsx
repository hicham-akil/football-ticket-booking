import { Input } from "../../../shared/ui/controls.jsx";
import { cardStyle } from "../../../shared/ui/card.jsx";
import { useEffect, useRef, useState } from "react";
import { money, matchName } from "../../../shared/lib/formatters.js";
import { get } from "../../../shared/api/services.js";
import { matchPath } from "../../matches/api/matchService.js";
import { bookingOpen, priceOK } from "../../../shared/lib/rules.js";
import { canResellTicket } from "../model/ticketResale.js";
import { ticketPath } from "../api/ticketService.js";
import { createListing } from "../../resale/api/resaleService.js";
import { useData } from "../../../shared/hooks/useData.js";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { Status } from "../../../shared/ui/Status.jsx";
import { Button } from "../../../shared/ui/button.jsx";

export function ResaleForm({ ticketId, listedTicket, loading, onClose, onPublished }) {
  // A detail link can refer to a ticket outside the current page or filter.
  const detail = useData(
    ticketId && !listedTicket && !loading ? ticketPath(ticketId) : null,
    { poll: 5000 },
  );
  const ticket = listedTicket ?? detail.data;
  const match = useData(ticket?.matchId ? matchPath(ticket.matchId) : null, {
    publicOnly: true,
  });
  const [draft, setDraft] = useState(null);
  const price = draft ?? String(ticket?.originalPrice ?? "");
  const action = useAction();
  const now = useNow();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function publish() {
    if (!canResellTicket(ticket, ticketId) || !priceOK(price, ticket.originalPrice)) {
      return;
    }
    action.run(async () => {
      const current = await get(matchPath(ticket.matchId));
      if (!mounted.current) return;
      if (current?.id !== ticket.matchId || !bookingOpen(current))
        throw new Error("This match is unavailable for resale.");
      await createListing({ ticketId, price: Number(price) });
      // An older request must never close a newly selected ticket's form.
      if (mounted.current) {
        onClose();
        onPublished();
      }
    });
  }

  if (loading) return null;
  if (detail.loading || detail.error || !canResellTicket(ticket, ticketId, now)) {
    return (
      <section className={cardStyle}>
        {detail.loading || detail.error ? (
          <Status state={detail} layout="detail" subject="ticket details" />
        ) : (
          <p role="alert">
            This ticket is unavailable for resale. Choose a valid ticket.
          </p>
        )}
        <Button secondary onClick={onClose}>
          Close
        </Button>
      </section>
    );
  }

  return (
    <section className={cardStyle}>
      <h2>List for resale</h2>
      <p>{matchName(ticket)}</p>
      <p>
        Ticket #{ticket.id} · {ticket.zoneName} · {ticket.seatRow}/{ticket.seatNumber}
      </p>
      <p>Maximum price: {money(ticket.originalPrice)}</p>
      <Status state={match} layout="detail" subject="match details" />
      {!match.loading && !match.error && !bookingOpen(match.data, now) && (
        <p role="alert">This match is unavailable for resale.</p>
      )}
      <label>
        Price (MAD)
        <Input
          type="number"
          min="0.01"
          step="0.01"
          autoFocus
          max={ticket.originalPrice}
          disabled={action.busy}
          value={price}
          onChange={(e) => setDraft(e.target.value)}
        />
      </label>
      <ActionError action={action} />
      <Button
        disabled={
          action.busy ||
          !bookingOpen(match.data, now) ||
          !priceOK(price, ticket.originalPrice)
        }
        onClick={publish}
      >
        Publish
      </Button>
      <Button secondary disabled={action.busy} onClick={onClose}>
        Close
      </Button>
    </section>
  );
}
