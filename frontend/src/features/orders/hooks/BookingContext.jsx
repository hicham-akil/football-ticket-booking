import { createContext, useContext, useState, useLayoutEffect, useRef } from "react";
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
    return () => {
      active.current = false;
    };
  }, []);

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
