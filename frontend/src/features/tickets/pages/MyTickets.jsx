import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MY_LISTINGS_ROUTE } from "../../../app/routes/Routes.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { FilterSelect } from "../../../shared/ui/Filters.jsx";
import { myTicketsPath } from "../api/ticketService.js";
import { resaleTicketId } from "../model/ticketResale.js";
import { TicketCard } from "../components/TicketCard.jsx";
import { ResaleForm } from "../components/ResaleForm.jsx";
import { buttonVariants } from "../../../shared/ui/button.jsx";

export function MyTickets() {
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState("");
  const [params, setParams] = useSearchParams();
  const selectedId = resaleTicketId(params.getAll("resell"));
  const ticketsState = useData(myTicketsPath(page, filter), { poll: 5000 });
  const tickets = list(ticketsState.data ?? ticketsState.stale);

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
        state={ticketsState}
        layout="grid"
        subject="tickets"
        showStale
        empty={filter ? "No tickets match this status." : "You have no tickets yet."}
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tickets.map((t) => (
          <TicketCard key={t.id} t={t} stale={!ticketsState.data} />
        ))}
      </div>
      {!ticketsState.error && params.has("resell") && (
        <ResaleForm
          key={selectedId}
          ticketId={selectedId}
          listedTicket={
            ticketsState.data && tickets.find((ticket) => ticket.id === selectedId)
          }
          loading={ticketsState.loading}
          onClose={closeResale}
          onPublished={ticketsState.refresh}
        />
      )}
      <PaginationBar data={ticketsState.data} page={page} setPage={setPage} />
      <div className="mt-4 flex justify-center">
        <Link className={buttonVariants({ variant: "outline" })} to={MY_LISTINGS_ROUTE}>
          My listings
        </Link>
      </div>
    </>
  );
}
