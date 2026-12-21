import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MY_LISTINGS_ROUTE } from "../../routes/Routes.jsx";
import { list } from "../../utils/services.js";
import { useData } from "../../hooks/useData.js";
import { Status } from "../../components/shared/Status.jsx";
import { Pagination } from "../../components/ui/pagination.jsx";
import { FilterSelect } from "../../components/shared/Filters.jsx";
import { myTicketsPath } from "../../utils/services/ticketService.js";
import { resaleTicketId } from "../../utils/ticketResale.js";
import { TicketCard } from "../../components/shared/tickets/TicketCard.jsx";
import { ResaleForm } from "../../components/shared/tickets/ResaleForm.jsx";
import { buttonStyle } from "../../components/ui/button.jsx";

export function MyTickets() {
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState("");
  const [params, setParams] = useSearchParams();
  const selectedId = resaleTicketId(params.getAll("resell"));
  const s = useData(myTicketsPath(page, filter), { poll: 5000 });
  const tickets = list(s.data ?? s.stale);

  function closeResale() {
    const next = new URLSearchParams(params);
    next.delete("resell");
    setParams(next, { replace: true });
  }
  return (
    <>
      <h1>My tickets</h1>
      <FilterSelect
        label="Status"
        value={filter}
        options={["VALID", "FOR_SALE", "CANCELLED", "USED"]}
        setValue={setFilter}
        setPage={setPage}
      />
      <Status
        state={s}
        subject="tickets"
        showStale
        empty={filter ? "No tickets match this status." : "You have no tickets yet."}
      />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
        {tickets.map((t) => (
          <TicketCard key={t.id} t={t} stale={!s.data} />
        ))}
      </div>
      {!s.error && params.has("resell") && (
        <ResaleForm
          key={selectedId}
          ticketId={selectedId}
          listedTicket={s.data && tickets.find((ticket) => ticket.id === selectedId)}
          loading={s.loading}
          onClose={closeResale}
          onPublished={s.refresh}
        />
      )}
      <Pagination data={s.data} page={page} setPage={setPage} />
      <Link className={buttonStyle(true)} to={MY_LISTINGS_ROUTE}>
        My listings
      </Link>
    </>
  );
}
