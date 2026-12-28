import { createContext, useContext, useState, useLayoutEffect, useRef } from "react";
import { ticketUpdates } from "../../../shared/api/services.js";
import { getOrder } from "../api/orderService.js";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { saveBooking, restoreBooking } from "../model/bookingState.js";

const BookingContext = createContext();

export const useBooking = () => useContext(BookingContext);

export function BookingProvider({ children }) {
  const { user } = useAuth();
  return (
    <Scoped key={user?.id ?? "visitor"} id={user?.id}>
      {children}
    </Scoped>
  );
}

function Scoped({ id, children }) {
  const [booking, set] = useState(() => restoreBooking(id));

  const current = useRef(booking);
  const active = useRef(false);
  useLayoutEffect(() => {
    active.current = true;
    // A different tab may have paid or cancelled this order. Never discard
    // a replacement cart or infer a terminal state from a network failure.
    async function reconcile() {
      const snapshot = current.current;
      if (!snapshot?.order) return;
      const fresh = await getOrder(snapshot.order.id).catch(() => null);
      if (
        !active.current ||
        current.current !== snapshot ||
        !fresh ||
        fresh.userId !== id ||
        fresh.id !== snapshot.order.id ||
        fresh.matchId !== snapshot.matchId
      )
        return;
      if (
        fresh.status === "EXPIRED" ||
        fresh.status === "CANCELLED" ||
        (fresh.status === "PAID" && fresh.paymentStatus === "ACCEPTED")
      ) {
        current.current = null;
        set(null);
        saveBooking(id, null);
      }
    }
    if (!current.current?.uncertain) reconcile();
    window.addEventListener("focus", reconcile);
    ticketUpdates?.addEventListener("message", reconcile);
    return () => {
      active.current = false;
      window.removeEventListener("focus", reconcile);
      ticketUpdates?.removeEventListener("message", reconcile);
    };
  }, [id]);

  // Compare the captured snapshot synchronously, including across route changes.
  function setBooking(value, expected = booking) {
    if (!active.current || current.current !== expected) return false;
    current.current = value;
    set(value);
    saveBooking(id, value);
    return true;
  }

  return (
    <BookingContext.Provider value={{ booking, setBooking }}>
      {children}
    </BookingContext.Provider>
  );
}
