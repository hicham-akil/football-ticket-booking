import React from "react";
import { Link, useParams } from "react-router-dom";
import { MY_TICKETS_ROUTE } from "../../../app/routes/Routes.jsx";
import { useData } from "../../../shared/hooks/useData.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { ticketPath } from "../api/ticketService.js";
import { TicketCard } from "../components/TicketCard.jsx";
import { resaleTicketId } from "../model/ticketResale.js";

export function TicketDetails() {
  const { id } = useParams();
  const ticketId = resaleTicketId([id]);
  const s = useData(ticketId ? ticketPath(ticketId) : null, { poll: 5000 });
  const ticket = s.data ?? s.stale;
  return (
    <>
      <Status state={s} subject="ticket details" showStale />
      {ticketId && ticket?.id === ticketId ? (
        <TicketCard t={ticket} stale={!s.data} />
      ) : (
        !s.loading &&
        !s.error && (
          <p role="alert">
            Ticket unavailable. <Link to={MY_TICKETS_ROUTE}>My tickets</Link>
          </p>
        )
      )}
    </>
  );
}
