import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MY_LISTINGS_ROUTE } from "../../../app/routes/Routes.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { Pagination } from "../../../shared/ui/pagination.jsx";
import { FilterSelect } from "../../../shared/ui/Filters.jsx";
import { myTicketsPath } from "../api/ticketService.js";
import { resaleTicketId } from "../model/ticketResale.js";
import { TicketCard } from "../components/TicketCard.jsx";
import { ResaleForm } from "../components/ResaleForm.jsx";
import { buttonStyle } from "../../../shared/ui/button.jsx";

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
