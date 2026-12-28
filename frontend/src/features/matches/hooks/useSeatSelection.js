import { readDraft, reviewSelection } from "../../orders/model/guestCart.js";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { CART_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useBooking } from "../../orders/hooks/BookingContext.jsx";
import { neighbors } from "../model/seatGuide.js";
import { getPublic, list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { useAction } from "../../../shared/hooks/useAction.js";
import { remaining, bookingOpen } from "../../../shared/lib/rules.js";
import { availableSelection, guestSelection } from "../model/seatReservation.js";
import {
  matchPath,
  matchZonesPath,
  seatsPath,
  reserveMatchSeats,
} from "../api/matchService.js";
import { reservationMessages } from "../model/reservationMessages.js";
export function useSeatSelection(id) {
  const auth = useAuth(),
    navigate = useNavigate(),
    { booking, setBooking } = useBooking(),
    now = useNow();

  const matchState = useData(matchPath(id), { publicOnly: true }),
    zones = useData(matchZonesPath(id), {
      all: true,
      poll: 10000,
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

  const stands = list(zones.data);

  const readOnly = auth.user && auth.user.role !== "SUPPORTER";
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

  const seats = useData(validZone ? seatsPath(id) : null, {
    inventory,
    poll: 5000,
    publicOnly: true,
  });

  const action = useAction();
  const available = list(seats.data);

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
  const open = !soldOut && validZone && bookingOpen(matchState.data, now);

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

  const cap = match?.maxTicketsPerUser;
  const limit = Number.isInteger(cap) && cap > 0 ? Math.min(10, cap) : 10;
  const held = booking && remaining(booking.expiresAt, now) !== 0;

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
    if (result.outcome === "rejected") throw result.error;

    action.setError(reservationMessages[result.outcome]);
  }
  async function suggest(count) {
    if (!open || held || action.busy || picks.length || count > limit || !seats.data)
      return;
    const controller = new AbortController();
    request.current = controller;
    const rows = [];
    const pages = new Map();
    // Read unfiltered pages in inventory order so a row may span two pages.
    for (let index = 0; index < (seats.data.totalPages || 1); index++) {
      const data =
        index === page
          ? seats.data
          : await getPublic(seatsPath(id), {
              params: { zoneId: selectedZoneId, page: index, size: 100 },
              signal: controller.signal,
            });
      if (controller.signal.aborted) return;
      for (const seat of list(data)) {
        if (seat.zoneId !== selectedZoneId || seat.matchId !== Number(id)) continue;
        rows.push(seat);
        pages.set(seat.id, index);
      }
      const group = neighbors(rows, count);
      if (group.length) {
        setZone(selectedZoneId);
        setPage(pages.get(group[0].id));
        setPicks(group.map((s) => ({ id: s.id, page: pages.get(s.id) })));
        setSelectionNotice("Consecutive seats selected. Review them before continuing.");
        return;
      }
    }
    setSelectionNotice(
      "No consecutive seats found for this group. Try another stand or fewer seats.",
    );
  }
  function changeZone(zoneId) {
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
          ? [...old, { id: seat.id, page }]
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
    reserve,
    changeZone,
    suggest,
    toggleSeat,
  };
}
