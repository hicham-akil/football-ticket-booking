import { cardStyle } from "../../components/ui/card.js";
import { StadiumHeader } from "../../components/shared/matches/StadiumHeader.jsx";
import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import {
  MATCHES_ROUTE,
  MARKETPLACE_ROUTE,
  CART_ROUTE,
} from "../../routes/Routes.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { SignInLink } from "../../components/shared/SignInLink.jsx";
import { useBooking } from "../../context/BookingContext.jsx";
import { list } from "../../utils/services.js";
import { useData } from "../../hooks/useData.js";
import { useNow } from "../../hooks/useNow.js";
import { money, date, matchName } from "../../utils/formatters.js";
import { Status } from "../../components/shared/Status.jsx";
import { useAction } from "../../hooks/useAction.js";
import { MatchTeams } from "../../components/shared/matches/MatchTeams.jsx";
import { ActionError } from "../../components/shared/ActionError.jsx";
import { remaining, bookingOpen, sumPrices } from "../../utils/rules.js";
import { Pagination } from "../../components/ui/pagination.jsx";
import {
  availableSelection,
  guestSelection,
} from "../../utils/seatReservation.js";
import {
  matchPath,
  matchZonesPath,
  seatsPath,
  reserveMatchSeats,
} from "../../utils/services/matchService.js";
import { SeatGrid } from "../../components/shared/matches/SeatGrid.jsx";
import { ZoneSelector } from "../../components/shared/matches/ZoneSelector.jsx";
import { buttonStyle, Button } from "../../components/ui/button.jsx";

export function MatchDetails() {
  const { id } = useParams();
  return <MatchScreen key={id} id={id} />;
}
function MatchScreen({ id }) {
  const auth = useAuth(),

  nav = useNavigate(), { booking, setBooking } = useBooking(),
  
  now = useNow();
  
  const m = useData(matchPath(id), { publicOnly: true }),
    zones = useData(matchZonesPath(id), {
      all: true,
      poll: 10000,
      publicOnly: true,
    });

  const { state } = useLocation();
  
  const [guest] = useState(
    () =>
      auth.user?.role === "SUPPORTER" &&
      guestSelection(state?.selection, Number(id)),
  );
  
  const [zone, setZone] = useState(guest?.zone ?? null);
  const [page, setPage] = useState(guest?.picks?.[0]?.page ?? 0);
  const [picks, setPicks] = useState(guest?.picks ?? []);
  
  const picked = picks.map((seat) => seat.id);
  
  const stands = list(zones.data);
  
  const z = zone ?? stands[0]?.zoneId;
  
  const validZone = stands.some((stand) => stand.zoneId === z);
  
  const inventory = {
    zoneId: z,
    page,
    pages: [...new Set(picks.map((s) => s.page))]
      .filter((index) => index !== page)
      .sort((a, b) => a - b),
  };
  
  const seats = useData(validZone ? seatsPath(id) : null, {
    inventory,
    poll: 5000,
    publicOnly: true,
  });
  
  const a = useAction();
  const available = list(seats.data);
  
  const selected = availableSelection(
    picked,
    seats.data?.rows ?? [],
    Number(id),
    z,
    now,
  );
  
  const match = m.data ?? m.stale;
  
  const open = validZone && bookingOpen(m.data, now);
  
  const request = useRef(null);
  
  const [selectionNotice, setSelectionNotice] = useState(
    guest
      ? "Review current seat availability and prices before reserving."
      : "",
  );

  useEffect(() => {
    if (!zones.data || zone == null || validZone) return;
    request.current?.abort();
    setPicks([]);
    setZone(null);
    setPage(0);
    setSelectionNotice(
      "This zone is no longer available. Select another zone.",
    );
  }, [zones.data, zone, validZone]);

  useEffect(() => () => request.current?.abort(), []);
  
  useEffect(() => {
    if (!seats.data || a.busy || selected.length === picked.length) return;
    setPicks(
      picks.filter((pick) => selected.some((seat) => seat.id === pick.id)),
    );
    setSelectionNotice(
      "Some seats are no longer available. Review your selection.",
    );
  }, [seats.data, a.busy, selected.length, picked.length]);

  const held = booking && remaining(booking.expiresAt, now) !== 0;

  async function reserve() {
    const controller = new AbortController();
    
    request.current = controller;
    setSelectionNotice("");
    
    const result = await reserveMatchSeats({
      match: m.data,
      zoneId: z,
      selected,
      inventory,
      signal: controller.signal,
    });
    
    if (controller.signal.aborted) return;
    if (result.outcome === "locked") {
      if (!setBooking(result.booking)) return;
      nav(CART_ROUTE);
      return;
    }

    if (result.ids)
      setPicks(picks.filter((pick) => result.ids.includes(pick.id)));
    seats.refresh();
    zones.refresh();
    if (result.outcome === "rejected") throw result.error;
    
    const messages = {
      changed:
        "Availability or pricing has changed. Review your selection before booking.",
      conflict:
        "Reservation declined. Check seat availability and the ticket limit.",
      unverified:
        "Could not verify availability. No reservation request was sent.",
      uncertain:
        "Reservation unconfirmed. Some seats may be on hold. Check availability before trying again.",
      expired: "The seat hold expired. Check availability before trying again.",
      closed: "Booking is closed for this match.",
      invalid: "Invalid seat selection.",
    };
    a.setError(messages[result.outcome]);
  }
  return (
    <>
      <Link className="inline-block mb-4 font-[650]" to={MATCHES_ROUTE}>
        ← All matches
      </Link>
      
      <Status state={m} subject="match details" showStale />
      {match && (
        <>
          <StadiumHeader>
            <MatchTeams match={match} />
            <h1>{matchName(match)}</h1>
            <p>
              {date(match.kickoffAt)} · {match.stadiumName}
            </p>
          </StadiumHeader>
          <div className="flex flex-wrap items-center gap-3 [border-bottom:1px_solid_#30302c] pb-2.5 mb-3">
            <span className={buttonStyle()} aria-current="page">
              Official tickets
            </span>
            <Link
              className={buttonStyle(true)}
              to={MARKETPLACE_ROUTE + "?matchId=" + id}
            >
              Official resale
            </Link>
          </div>
          {m.data && !bookingOpen(m.data, now) && (
            <p className="text-[#fca5a5]">
              Booking is not open for this match.
            </p>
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
              selectedZone={z}
              busy={a.busy}
              onChange={(zoneId) => {
                setZone(zoneId);
                setPicks([]);
                setPage(0);
                setSelectionNotice("");
                a.setError("");
              }}
            />
            <section className={cardStyle}>
              <h2>Choose your seats</h2>
              <div
                className="mt-3 mb-5 rounded-xl p-4 text-center text-[11px] bg-[#20231f] text-[#ccc]"
                aria-hidden="true"
              >
                <div className="relative mx-auto mb-2 w-[min(100%,300px)] h-[130px] rounded-[5px] [background:repeating-linear-gradient(90deg,#25834e_0px,#25834e_30px,#2d9259_30px,#2d9259_60px)] [border:5px_solid_#d6e9dc] [outline:1px_solid_#b4c8ba] before:absolute before:inset-2 before:[border:1px_solid_white] after:absolute after:left-1/2 after:inset-y-2 after:[border-left:1px_solid_white]">
                  <i className="absolute top-1/2 left-1/2 size-[38px] -translate-1/2 rounded-full border border-solid border-white" />
                  <b className="absolute top-1/2 left-2 w-[34px] h-[58px] -translate-y-1/2 border border-solid border-white" />
                  <em className="absolute top-1/2 right-2 w-[34px] h-[58px] -translate-y-1/2 border border-solid border-white" />
                </div>
                <span>Pitch illustration</span>
              </div>
              <p>
                Green = available · Yellow = held · Red = sold · Blue = selected
              </p>
              <Status
                state={seats}
                subject="seats"
                empty="No seats were found in this stand."
              />
              <SeatGrid
                available={available}
                now={now}
                picked={picked}
                disabled={!open || a.busy || held}
                onToggle={(seat) => {
                  setZone(z);
                  setSelectionNotice("");
                  setPicks((old) =>
                    old.some((pick) => pick.id === seat.id)
                      ? old.filter((x) => x.id !== seat.id)
                      : old.length < 10
                        ? [...old, { id: seat.id, page }]
                        : old,
                  );
                }}
              />
              {(page > 0 || seats.data?.totalPages > 1) && (
                <Pagination
                  data={seats.data}
                  page={page}
                  setPage={setPage}
                  disabled={a.busy}
                />
              )}
              <div
                data-testid="selection-summary"
                className="mt-5 mb-3 p-4 grid grid-cols-[1fr_auto] gap-1.5 bg-[#211e15] border border-solid border-[#5c4b27] rounded-lg max-[761px]:text-[14px] [&_span]:font-extrabold [&_span]:text-gold [&_small]:text-muted"
              >
                <strong>
                  {selected.length} {selected.length === 1 ? "seat" : "seats"}
                </strong>
                <span>{money(sumPrices(selected))}</span>
                <small>
                  Up to 10 seats per request. The server enforces a per-user
                  limit of 4 tickets by default.
                </small>
              </div>
              {selectionNotice && <p role="status">{selectionNotice}</p>}
              <ActionError action={a} />
              {auth.user?.role === "SUPPORTER" ? (
                <Button
                  busy={a.busy}
                  disabled={
                    !open ||
                    held ||
                    !picked.length ||
                    selected.length !== picked.length
                  }
                  onClick={() => a.run(reserve)}
                >
                  {a.busy ? "Checking…" : "Reserve seats"}
                </Button>
              ) : (
                <SignInLink selection={{ matchId: Number(id), zone: z, picks }}>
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
