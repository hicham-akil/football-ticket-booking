import { readDraft, reviewSelection } from "../../orders/model/guestCart.js";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { CART_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useBooking } from "../../orders/hooks/BookingContext.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { useAction } from "../../../shared/hooks/useAction.js";
import { remaining, timestamp, bookingOpen } from "../../../shared/lib/rules.js";
import { availableSelection, guestSelection } from "../model/seatReservation.js";
import {
  matchPath,
  matchZonesPath,
  seatsPath,
  reserveMatchSeats,
  suggestSeats,
} from "../api/matchService.js";
import { reservationMessages } from "../model/reservationMessages.js";
export function useSeatSelection(id) {
  const auth = useAuth(),
    navigate = useNavigate(),
    { booking, setBooking } = useBooking(),
    now = useNow();

  const readOnly = auth.user && auth.user.role !== "SUPPORTER";
  const matchState = useData(matchPath(id), {
      publicOnly: true,
      poll: readOnly ? 0 : 30000,
    }),
    zones = useData(matchZonesPath(id), {
      all: true,
      poll: readOnly ? 0 : 20000,
      publicOnly: true,
    });

  const { state } = useLocation();

  const [guest] = useState(() => {
    if (auth.user && auth.user.role !== "SUPPORTER") return null;
    if (state?.reviewCart) return reviewSelection(readDraft(), Number(id));
    return auth.user && guestSelection(state?.selection, Number(id));
  });

  const [zone, setZone] = useState(guest?.zone ?? null);
  const [page, setPage] = useState(guest?.page ?? guest?.picks?.[0]?.page ?? 0);
  const [picks, setPicks] = useState(guest?.picks ?? []);

  const picked = picks.map((seat) => seat.id);

  const stands = list(zones.data ?? zones.stale);

  const selectedZoneId = readOnly ? null : (zone ?? stands[0]?.zoneId);

  const validZone = stands.some((stand) => stand.zoneId === selectedZoneId);

  const inventory = {
    zoneId: selectedZoneId,
    page,
    pages: [
      ...new Set([
        ...picks.map((pick) => pick.page),
        ...(zone === guest?.zone ? (guest?.pages ?? []) : []),
      ]),
    ]
      .filter((index) => index !== page)
      .sort((firstPage, secondPage) => firstPage - secondPage),
  };

  const held = booking && (booking.uncertain || remaining(booking.expiresAt, now) !== 0);
  const seats = useData(validZone ? seatsPath(id) : null, {
    inventory,
    poll: bookingOpen(matchState.data, now) && !held ? 10000 : 0,
    publicOnly: true,
  });

  const action = useAction();
  const available = list(seats.data ?? seats.stale);

  const selected = availableSelection(
    picked,
    seats.data?.rows ?? [],
    Number(id),
    selectedZoneId,
    now,
  );

  const match = matchState.data ?? matchState.stale;

  const soldOut = zones.data
    ? stands.every((s) => s.availableSeats === 0)
    : matchState.data?.availableSeats === 0;
  const open = !!zones.data && !soldOut && validZone && bookingOpen(matchState.data, now);

  const request = useRef(null);

  const [selectionNotice, setSelectionNotice] = useState(
    guest ? "Review current seat availability and prices before reserving." : "",
  );

  // A removed zone invalidates requests for its inventory as well as the picks.
  useEffect(() => () => request.current?.abort(), [selectedZoneId]);

  if (zones.data && zone != null && !validZone) {
    setPicks([]);
    setZone(null);
    setPage(0);
    setSelectionNotice("This zone is no longer available. Select another zone.");
  } else if (seats.data && !action.busy && selected.length !== picked.length) {
    setPicks(picks.filter((pick) => selected.some((seat) => seat.id === pick.id)));
    setSelectionNotice("Some seats are no longer available. Review your selection.");
  }

  const priceChanged =
    seats.data &&
    selected.some((seat) => {
      const pick = picks.find((item) => item.id === seat.id);
      return pick?.price != null && pick.price !== seat.price;
    });
  if (priceChanged && !action.busy && selected.length === picked.length) {
    setPicks(
      picks.map((pick) => ({
        ...pick,
        price: selected.find((seat) => seat.id === pick.id).price,
      })),
    );
    setSelectionNotice(
      "A seat price changed. Review the updated total before continuing.",
    );
  }

  const cap = match?.maxTicketsPerUser;
  const limit = Number.isInteger(cap) && cap > 0 ? Math.min(10, cap) : 10;
  const reserved =
    held && !booking.uncertain && booking.matchId === Number(id)
      ? (booking.seats ?? [])
          .filter((seat) =>
            available.some(
              (live) =>
                live.id === seat.id &&
                timestamp(live.lockExpiresAt) === timestamp(booking.expiresAt),
            ),
          )
          .map((seat) => seat.id)
      : [];

  async function reserve() {
    const controller = new AbortController();

    request.current = controller;
    setSelectionNotice("");

    const result = await reserveMatchSeats({
      match: matchState.data,
      zoneId: selectedZoneId,
      selected,
      inventory,
      signal: controller.signal,
    });

    if (controller.signal.aborted) return;
    if (result.outcome === "locked") {
      if (!setBooking(result.booking)) return;
      navigate(CART_ROUTE);
      return true;
    }

    if (result.ids) setPicks(picks.filter((pick) => result.ids.includes(pick.id)));
    seats.refresh();
    zones.refresh();
    matchState.refresh();
    if (result.outcome === "rejected") throw result.error;

    action.setError(reservationMessages[result.outcome]);
  }
  async function suggest(count) {
    if (!open || held || action.busy || picks.length || count > limit || !seats.data)
      return;
    const controller = new AbortController();
    request.current = controller;
    const group = await suggestSeats(id, selectedZoneId, count, controller.signal);
    if (controller.signal.aborted) return;
    if (
      Array.isArray(group) &&
      group.length === count &&
      new Set(group.map((seat) => seat?.id)).size === count &&
      group.every(
        (seat) =>
          Number.isSafeInteger(seat?.id) &&
          seat.id > 0 &&
          Number.isSafeInteger(seat.page) &&
          seat.page >= 0 &&
          seat.page < (seats.data.totalPages || 1),
      )
    ) {
      setZone(selectedZoneId);
      setPage(group[0].page);
      setPicks(group.map(({ id, page }) => ({ id, page })));
      setSelectionNotice("Consecutive seats selected. Review them before continuing.");
      return;
    }
    setSelectionNotice(
      "No consecutive seats found for this group. Try another stand or fewer seats.",
    );
  }
  function changeZone(zoneId) {
    request.current?.abort();
    setZone(zoneId);
    setPicks([]);
    setPage(0);
    setSelectionNotice("");
    action.setError("");
  }
  function toggleSeat(seat) {
    setZone(selectedZoneId);
    setSelectionNotice("");
    setPicks((old) =>
      old.some((pick) => pick.id === seat.id)
        ? old.filter((x) => x.id !== seat.id)
        : old.length < limit
          ? [...old, { id: seat.id, page, price: seat.price }]
          : old,
    );
  }
  return {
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
  };
}
