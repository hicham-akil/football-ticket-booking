import React from "react";
import { Router } from "./routes/Router.jsx";
import { BookingProvider } from "../features/orders/hooks/BookingContext.jsx";

export function App() {
  return (
    <BookingProvider>
      <Router />
    </BookingProvider>
  );
}
