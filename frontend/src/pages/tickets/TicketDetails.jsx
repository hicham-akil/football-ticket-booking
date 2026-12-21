import React from "react";
import { Link, useParams } from "react-router-dom";
import { MY_TICKETS_ROUTE } from "../../routes/Routes.jsx";
import { useData } from "../../hooks/useData.js";
import { Status } from "../../components/shared/Status.jsx";
import { ticketPath } from "../../utils/services/ticketService.js";
import { TicketCard } from "../../components/shared/tickets/TicketCard.jsx";
import { resaleTicketId } from "../../utils/ticketResale.js";

export function TicketDetails() {
  const { id } = useParams();
  const ticketId = resaleTicketId([id]);
  const s = useData(ticketId ? ticketPath(ticketId) : null, { poll: 5000 });
  return (
    <>
      <Status state={s} />
      {!s.loading && !s.error && (
        ticketId && s.data?.id === ticketId ? (
          <TicketCard t={s.data} />
        ) : (
          <p role="alert">Ticket unavailable. <Link to={MY_TICKETS_ROUTE}>My tickets</Link></p>
        )
      )}
    </>
  );
}
