import { Field, Input } from "../../../shared/ui/controls.jsx";
import { Card } from "../../../shared/ui/card.jsx";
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
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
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
  const flash = useFlash();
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
      flash.success("Ticket listed on official resale.");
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
      <Card as="section" className="my-5 grid gap-3">
        {detail.loading || detail.error ? (
          <Status state={detail} layout="detail" subject="ticket details" />
        ) : (
          <p role="alert" className="text-meta text-danger">
            This ticket is unavailable for resale. Choose a valid ticket.
          </p>
        )}
        <Button variant="outline" className="w-fit" onClick={onClose}>
          Close
        </Button>
      </Card>
    );
  }

  return (
    <Card as="section" className="my-5 grid gap-3">
      <h2 className="m-0">List for resale</h2>
      <p className="text-meta font-semibold">{matchName(ticket)}</p>
      <p className="text-legend text-muted-foreground">
        Ticket #{ticket.id} · {ticket.zoneName} · {ticket.seatRow}/{ticket.seatNumber}
      </p>
      <p className="text-meta text-ink-soft">
        Maximum price: {money(ticket.originalPrice)}
      </p>
      <Status state={match} layout="detail" subject="match details" />
      {!match.loading && !match.error && !bookingOpen(match.data, now) && (
        <p role="alert" className="text-meta text-danger">
          This match is unavailable for resale.
        </p>
      )}
      <Field label="Price (MAD)" className="max-w-xs">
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
      </Field>
      <ActionError action={action} />
      <div className="flex flex-wrap gap-2 pt-1">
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
        <Button variant="outline" disabled={action.busy} onClick={onClose}>
          Close
        </Button>
      </div>
    </Card>
  );
}
