import { Clock3 } from "lucide-react";
import React, { useState, useEffect, useRef } from "react";
import { remaining } from "../lib/rules.js";

export function Countdown({ expiry, onExpire }) {
  const [now, setNow] = useState(Date.now());
  const notified = useRef(false);
  const n = remaining(expiry, now);
  useEffect(() => {
    notified.current = false;
  }, [expiry]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (n === 0 && !notified.current) {
      notified.current = true;
      onExpire?.();
    }
  }, [n, onExpire]);
  return (
    <div
      className="flex gap-2 justify-between items-center rounded-control bg-soft text-ink p-3 text-control [&_strong]:text-section [&_strong]:tabular-nums"
      role="timer"
    >
      <Clock3 size={16} aria-hidden="true" />
      {n ? "Time left" : "Reservation expired"}{" "}
      <strong>
        {String(Math.floor(n / 60)).padStart(2, "0")}:{String(n % 60).padStart(2, "0")}
      </strong>
    </div>
  );
}
