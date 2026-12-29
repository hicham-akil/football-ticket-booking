import { Clock3 } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { remaining } from "../lib/rules.js";

export function Countdown({
  expiry,
  onExpire,
  label = "Time left",
  expired = "Reservation expired",
}) {
  const [now, setNow] = useState(Date.now);
  const notified = useRef(false);
  const n = remaining(expiry, now);
  useEffect(() => {
    notified.current = false;
  }, [expiry]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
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
      className={
        "flex flex-wrap gap-2 justify-between items-center rounded-control p-3 text-control [&_strong]:text-section [&_strong]:tabular-nums " +
        (n <= 60 ? "bg-warning-soft text-warning" : "bg-soft text-ink")
      }
      role="timer"
    >
      <Clock3 size={16} aria-hidden="true" />
      {n == null ? "Deadline unavailable" : n ? label : expired}{" "}
      {n != null && (
        <strong>
          {String(Math.floor(n / 60)).padStart(2, "0")}:{String(n % 60).padStart(2, "0")}
        </strong>
      )}
    </div>
  );
}
