import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { CART_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useBooking } from "../../orders/hooks/BookingContext.jsx";
import { list } from "../../../shared/api/services.js";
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

  const [guest] = useState(
    () => auth.user?.role === "SUPPORTER" && guestSelection(state?.selection, Number(id)),
  );

  const [zone, setZone] = useState(guest?.zone ?? null);
  const [page, setPage] = useState(guest?.picks?.[0]?.page ?? 0);
  const [picks, setPicks] = useState(guest?.picks ?? []);

  const picked = picks.map((seat) => seat.id);

  const stands = list(zones.data);

  const selectedZoneId = zone ?? stands[0]?.zoneId;

  const validZone = stands.some((stand) => stand.zoneId === selectedZoneId);

  const inventory = {
    zoneId: selectedZoneId,
    page,
    pages: [...new Set(picks.map((pick) => pick.page))]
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

  const open = validZone && bookingOpen(matchState.data, now);

  const request = useRef(null);

  const [selectionNotice, setSelectionNotice] = useState(
    guest ? "Review current seat availability and prices before reserving." : "",
  );

  useEffect(() => {
    if (!zones.data || zone == null || validZone) return;
    request.current?.abort();
    setPicks([]);
    setZone(null);
    setPage(0);
    setSelectionNotice("This zone is no longer available. Select another zone.");
  }, [zones.data, zone, validZone]);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!seats.data || action.busy || selected.length === picked.length) return;
    setPicks(picks.filter((pick) => selected.some((seat) => seat.id === pick.id)));
    setSelectionNotice("Some seats are no longer available. Review your selection.");
  }, [seats.data, action.busy, selected.length, picked.length]);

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
      return;
    }

    if (result.ids) setPicks(picks.filter((pick) => result.ids.includes(pick.id)));
    seats.refresh();
    zones.refresh();
    if (result.outcome === "rejected") throw result.error;

    action.setError(reservationMessages[result.outcome]);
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
        : old.length < 10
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
  };
}
