import React, { useState, useEffect, useRef } from "react";
import { remaining } from "../../utils/rules.js";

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
      className="flex justify-between items-center rounded-[10px] bg-[#332014] text-[#ffb078] border border-solid border-[#f97316] p-[18px] max-[651px]:text-[14px] [&_strong]:text-[28px] [&_strong]:tabular-nums"
      role="status"
    >
      {n ? "Time left" : "Reservation expired"}{" "}
      <strong>
        {String(Math.floor(n / 60)).padStart(2, "0")}:
        {String(n % 60).padStart(2, "0")}
      </strong>
    </div>
  );
}
