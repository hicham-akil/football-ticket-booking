import { useConfirmation } from "../../../shared/ui/modal.jsx";
import { useSandboxPayments } from "../../../shared/hooks/paymentCapabilities.js";
import { ChevronLeft } from "lucide-react";
import { Skeleton } from "../../../shared/ui/skeleton.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { useState } from "react";
import { list } from "../../../shared/api/services.js";
import { Steps } from "../../../shared/ui/Steps.jsx";
import { SummaryCard } from "../../../shared/ui/SummaryCard.jsx";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  MATCHES_ROUTE,
  MARKETPLACE_ROUTE,
  CART_ROUTE,
} from "../../../app/routes/Routes.jsx";
import { saveDraft } from "../../orders/model/guestCart.js";
import { money, kickoff, matchName } from "../../../shared/lib/formatters.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { MatchTeams } from "../../../shared/ui/MatchTeams.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { bookingOpen, sumPrices } from "../../../shared/lib/rules.js";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { SeatGrid } from "../components/SeatGrid.jsx";
import { ZoneSelector } from "../components/ZoneSelector.jsx";
import { buttonVariants, Button } from "../../../shared/ui/button.jsx";
import { Stadium } from "../components/Stadium.jsx";
import { useSeatSelection } from "../hooks/useSeatSelection.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";

const workspace =
  "grid grid-cols-[minmax(0,1fr)_var(--fp-zone-width)_var(--container-summary)] items-start gap-4 max-[1051px]:grid-cols-[minmax(0,1fr)_var(--fp-zone-width)] max-[801px]:grid-cols-1";

function BookingSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading match details…</span>
      <div className="grid justify-items-center gap-5 py-5">
        <Skeleton className="h-16 w-full max-w-120" />
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-6 w-full max-w-96" />
      </div>
      <div className={workspace}>
        <Card className="min-[801px]:col-start-2 min-[801px]:row-start-1 grid gap-2">
          <Skeleton className="h-6 w-20" />
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-17" />
          ))}
        </Card>
        <Card className="grid gap-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="aspect-7/5 rounded-[30%]" />
          <Skeleton className="h-48" />
        </Card>
        <Skeleton className="h-64 max-[1051px]:col-span-full" />
      </div>
    </div>
  );
}
export function MatchDetails() {
  const { id } = useParams();
  return <MatchScreen key={id} id={id} />;
}
function MatchScreen({ id }) {
  const sandbox = useSandboxPayments();
  const {
    auth,
    now,
    matchState,
    zones,
    selectedZoneId,
    page,
    setPage,
    picks,
    picked,
    limit,
    seats,
    action,
    available,
    selected,
    match,
    open,
    soldOut,
    selectionNotice,
    held,
    reserved,
    reserve,
    changeZone,
    suggest,
    toggleSeat,
  } = useSeatSelection(id);
  const navigate = useNavigate();
  const [highlight, setHighlight] = useState(null);
  const flash = useFlash();
  const stands = list(zones.data ?? zones.stale);
  const stand = stands.find((s) => s.zoneId === selectedZoneId);
  const [ask, confirmation] = useConfirmation();
  async function selectZone(zoneId) {
    if (action.busy || zoneId === selectedZoneId) return;
    if (
      picks.length &&
      !(await ask(
        "Change zone?",
        "Switching zones clears your selected seats. Keep this zone to retain them.",
        "Change zone",
      ))
    )
      return;
    changeZone(zoneId);
  }
  return (
    <>
      {confirmation}
      <Link
        className="mb-4 inline-flex items-center gap-1 text-meta font-semibold text-ink-soft hover:text-ink"
        to={MATCHES_ROUTE}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        All matches
      </Link>

      {matchState.loading && !matchState.refreshing && !match ? (
        <BookingSkeleton />
      ) : (
        <Status state={matchState} layout="detail" subject="match details" showStale />
      )}
      {match && (
        <>
          <header className="text-center border-b border-divider pb-5">
            <h1 className="max-w-180 mx-auto">
              <MatchTeams large match={match} />
            </h1>
            <p className="text-control text-ink-soft">
              {kickoff(match.kickoffAt)} · {match.stadiumName}
            </p>
          </header>
          {auth.user && auth.user.role !== "SUPPORTER" ? (
            <Card className="mt-5 grid gap-3">
              <h2>Zone prices and availability</h2>
              <Status state={zones} subject="zones" showStale />
              {stands.map((stand) => (
                <div
                  key={stand.zoneId}
                  className="flex flex-wrap items-center gap-3 border-t border-divider pt-3"
                >
                  <strong className="mr-auto">{stand.zoneName}</strong>
                  <span>{stand.availableSeats} available</span>
                  <span>{money(stand.price)}</span>
                </div>
              ))}
            </Card>
          ) : (
            <>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <span className={buttonVariants()} aria-current="page">
                  Official tickets
                </span>
                <Link
                  className={buttonVariants({ variant: "outline" })}
                  to={MARKETPLACE_ROUTE + "?matchId=" + id}
                >
                  Official resale
                </Link>
              </div>
              {match.salesPaused ? (
                <p role="status" className="my-4 text-center text-warning">
                  Ticket sales are paused. Existing reservations keep their original
                  deadlines.
                </p>
              ) : soldOut ? (
                <p role="status" className="my-4 text-center">
                  No seats available. Check official resale or try again later.
                </p>
              ) : (
                <Steps />
              )}
              {matchState.data &&
                !match.salesPaused &&
                !bookingOpen(matchState.data, now) && (
                  <p className="text-danger">Booking is not open for this match.</p>
                )}
              {held && (
                <p>
                  You already have a reservation or order in progress.{" "}
                  <Link to={CART_ROUTE}>Open cart</Link>
                </p>
              )}
              <div data-testid="booking-workspace" className={workspace}>
                <ZoneSelector
                  zones={zones}
                  stands={stands}
                  selectedZone={selectedZoneId}
                  highlight={highlight}
                  onHighlight={setHighlight}
                  busy={action.busy || !zones.data}
                  onChange={selectZone}
                />
                <Card as="section" className="min-w-0 max-tablet:p-3">
                  <h2>Choose your seats</h2>
                  <p className="mb-3 text-legend text-muted-foreground">
                    Schematic stadium map. Stand positions are approximate. Follow venue
                    signs on matchday.
                  </p>
                  <Stadium
                    stands={stands}
                    selectedZone={selectedZoneId}
                    highlight={highlight}
                    onHighlight={setHighlight}
                    onChange={selectZone}
                    busy={action.busy || !zones.data}
                  />
                  {stand && (
                    <p className="mt-2 text-legend text-ink-soft">
                      <strong>{stand.zoneName}</strong> · {stand.availableSeats} available
                      at {money(stand.price)} each
                    </p>
                  )}
                  <Status
                    state={seats}
                    layout="seats"
                    showStale
                    subject="seats"
                    empty="No seats were found in this stand."
                  />
                  {open && !held && !picked.length && seats.data && limit >= 2 && (
                    <div className="mt-3 flex flex-wrap gap-2 items-center">
                      <span className="text-meta">Consecutive seats</span>
                      {Array.from(
                        { length: Math.min(limit, stand?.availableSeats ?? 0) - 1 },
                        (_, i) => i + 2,
                      ).map((n) => (
                        <Button
                          key={n}
                          variant="outline"
                          disabled={action.busy}
                          onClick={() => action.run(() => suggest(n))}
                        >
                          Find {n} together
                        </Button>
                      ))}
                    </div>
                  )}
                  <SeatGrid
                    available={available}
                    now={now}
                    picked={picked}
                    reserved={reserved}
                    limit={limit}
                    disabled={!open || !seats.data || action.busy || held}
                    onToggle={toggleSeat}
                  />
                  {(page > 0 || seats.data?.totalPages > 1) && (
                    <PaginationBar
                      data={seats.data}
                      page={page}
                      setPage={setPage}
                      disabled={action.busy}
                    />
                  )}
                </Card>
                <SummaryCard>
                  <div>
                    <h2>{matchName(match)}</h2>
                    <p className="text-on-dark">
                      {kickoff(match.kickoffAt)} · {match.stadiumName}
                    </p>
                  </div>
                  {selected.length > 0 && (
                    <ul className="grid gap-2 border-y border-white/25 py-3">
                      {selected.map((seat) => (
                        <li
                          key={seat.id}
                          className="flex flex-wrap justify-between gap-1"
                        >
                          <span>
                            Row {seat.seatRow}, seat {seat.seatNumber}
                          </span>
                          {money(seat.price)}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div data-testid="selection-summary" className="grid gap-1">
                    <strong>
                      {selected.length} {selected.length === 1 ? "seat" : "seats"}
                    </strong>
                    <span className="text-price font-bold tracking-price">
                      {money(sumPrices(selected))}
                    </span>
                    <small className="text-legend text-on-dark">
                      Select up to {limit} per request.
                      {picked.length > limit && " Remove seats to continue."}
                    </small>
                  </div>
                  {picked.length > 0 && selected.length !== picked.length && (
                    <p role="status">Checking current availability and prices…</p>
                  )}
                  {!auth.user && (
                    <p className="text-meta text-on-dark">
                      Adding seats to your cart does not reserve them. Sign in at checkout
                      to confirm availability.
                    </p>
                  )}
                  {selectionNotice && <p role="status">{selectionNotice}</p>}
                  <ActionError action={action} />
                  {soldOut || match.salesPaused || !sandbox ? null : auth.user?.role ===
                    "SUPPORTER" ? (
                    <Button
                      variant="inverse"
                      busy={action.busy}
                      loadingLabel="Checking…"
                      disabled={
                        !open ||
                        held ||
                        !picked.length ||
                        picked.length > limit ||
                        selected.length !== picked.length
                      }
                      onClick={() =>
                        action.run(async () => {
                          if (await reserve())
                            flash.success(
                              "Seats reserved. Check the deadline in your cart.",
                            );
                        })
                      }
                    >
                      Reserve seats
                    </Button>
                  ) : !auth.user ? (
                    <Button
                      variant="inverse"
                      disabled={
                        !open ||
                        !picked.length ||
                        picked.length > limit ||
                        selected.length !== picked.length
                      }
                      onClick={() => {
                        saveDraft({
                          matchId: Number(id),
                          zoneId: selectedZoneId,
                          page,
                          seats: selected.map((seat) => ({
                            ...seat,
                            page: seats.data.pageBySeat.get(seat.id),
                          })),
                          pages: [
                            ...new Set(
                              selected.map((seat) => seats.data.pageBySeat.get(seat.id)),
                            ),
                          ],
                        });
                        navigate(CART_ROUTE);
                      }}
                    >
                      Add to cart
                    </Button>
                  ) : null}
                </SummaryCard>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
