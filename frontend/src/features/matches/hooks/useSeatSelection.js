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
    nav = useNavigate(),
    { booking, setBooking } = useBooking(),
    now = useNow();

  const m = useData(matchPath(id), { publicOnly: true }),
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

  const selected = availableSelection(picked, seats.data?.rows ?? [], Number(id), z, now);

  const match = m.data ?? m.stale;

  const open = validZone && bookingOpen(m.data, now);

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
    if (!seats.data || a.busy || selected.length === picked.length) return;
    setPicks(picks.filter((pick) => selected.some((seat) => seat.id === pick.id)));
    setSelectionNotice("Some seats are no longer available. Review your selection.");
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

    if (result.ids) setPicks(picks.filter((pick) => result.ids.includes(pick.id)));
    seats.refresh();
    zones.refresh();
    if (result.outcome === "rejected") throw result.error;

    a.setError(reservationMessages[result.outcome]);
  }
  function changeZone(zoneId) {
    setZone(zoneId);
    setPicks([]);
    setPage(0);
    setSelectionNotice("");
    a.setError("");
  }
  function toggleSeat(seat) {
    setZone(z);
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
    m,
    zones,
    z,
    page,
    setPage,
    picks,
    picked,
    seats,
    a,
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
