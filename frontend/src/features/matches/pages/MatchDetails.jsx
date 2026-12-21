import { cardStyle } from "../../../shared/ui/card.jsx";
import { StadiumHeader } from "../components/StadiumHeader.jsx";
import { Link, useParams } from "react-router-dom";
import {
  MATCHES_ROUTE,
  MARKETPLACE_ROUTE,
  CART_ROUTE,
} from "../../../app/routes/Routes.jsx";
import { SignInLink } from "../../auth/components/SignInLink.jsx";
import { money, date, matchName } from "../../../shared/lib/formatters.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { MatchTeams } from "../components/MatchTeams.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { bookingOpen, sumPrices } from "../../../shared/lib/rules.js";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { SeatGrid } from "../components/SeatGrid.jsx";
import { ZoneSelector } from "../components/ZoneSelector.jsx";
import { buttonStyle, Button } from "../../../shared/ui/button.jsx";
import { Pitch } from "../components/Pitch.jsx";
import { useSeatSelection } from "../hooks/useSeatSelection.js";

export function MatchDetails() {
  const { id } = useParams();
  return <MatchScreen key={id} id={id} />;
}
function MatchScreen({ id }) {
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
    seats,
    action,
    available,
    selected,
    match,
    open,
    selectionNotice,
    held,
    reserve,
    changeZone,
    toggleSeat,
  } = useSeatSelection(id);
  return (
    <>
      <Link className="inline-block mb-4 font-[650]" to={MATCHES_ROUTE}>
        ← All matches
      </Link>

      <Status state={matchState} layout="detail" subject="match details" showStale />
      {match && (
        <>
          <StadiumHeader>
            <MatchTeams match={match} />
            <h1>{matchName(match)}</h1>
            <p>
              {date(match.kickoffAt)} · {match.stadiumName}
            </p>
          </StadiumHeader>
          <div className="flex flex-wrap items-center gap-3 border-b border-line pb-2.5 mb-3">
            <span className={buttonStyle()} aria-current="page">
              Official tickets
            </span>
            <Link className={buttonStyle(true)} to={MARKETPLACE_ROUTE + "?matchId=" + id}>
              Official resale
            </Link>
          </div>
          {matchState.data && !bookingOpen(matchState.data, now) && (
            <p className="text-danger">Booking is not open for this match.</p>
          )}
          {held && (
            <p>
              You already have a reservation or order in progress.{" "}
              <Link to={CART_ROUTE}>Open cart</Link>
            </p>
          )}
          <div className="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-[22px] max-[761px]:grid-cols-1 max-[761px]:gap-2 [&_h2]:text-[20px] [&_h2]:mt-0">
            <ZoneSelector
              zones={zones}
              selectedZone={selectedZoneId}
              busy={action.busy}
              onChange={changeZone}
            />
            <section className={cardStyle}>
              <h2>Choose your seats</h2>
              <Pitch />
              <p>Green = available · Yellow = held · Red = sold · Blue = selected</p>
              <Status
                state={seats}
                layout="seats"
                subject="seats"
                empty="No seats were found in this stand."
              />
              <SeatGrid
                available={available}
                now={now}
                picked={picked}
                disabled={!open || action.busy || held}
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
              <div
                data-testid="selection-summary"
                className="mt-5 mb-3 p-4 grid grid-cols-[1fr_auto] gap-1.5 bg-legacy-summary border border-solid border-legacy-summary-border rounded-lg max-[761px]:text-[14px] [&_span]:font-extrabold [&_span]:text-gold [&_small]:text-legacy-muted"
              >
                <strong>
                  {selected.length} {selected.length === 1 ? "seat" : "seats"}
                </strong>
                <span>{money(sumPrices(selected))}</span>
                <small>
                  Up to 10 seats per request. The server enforces a per-user limit of 4
                  tickets by default.
                </small>
              </div>
              {selectionNotice && <p role="status">{selectionNotice}</p>}
              <ActionError action={action} />
              {auth.user?.role === "SUPPORTER" ? (
                <Button
                  busy={action.busy}
                  loadingLabel="Checking…"
                  disabled={
                    !open || held || !picked.length || selected.length !== picked.length
                  }
                  onClick={() => action.run(reserve)}
                >
                  Reserve seats
                </Button>
              ) : (
                <SignInLink
                  selection={{ matchId: Number(id), zone: selectedZoneId, picks }}
                >
                  Sign in as a supporter
                </SignInLink>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
