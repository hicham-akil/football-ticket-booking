import { Button } from "../../../shared/ui/button.jsx";
import { enumLabel } from "../../../shared/lib/formatters.js";
import { seatAvailable } from "../../../shared/lib/rules.js";

function seatColor(selected, free, status) {
  if (selected) return "bg-selected text-white disabled:opacity-50";
  if (!free && status === "LOCKED")
    return "bg-held text-legacy-held-ink disabled:opacity-80";
  if (!free && status === "SOLD") return "bg-sold text-white disabled:opacity-80";
  return "bg-available text-legacy-seat-ink disabled:opacity-80";
}

export function SeatGrid({ available, now, picked, disabled, onToggle }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(62px,1fr))] gap-2">
      {available.map((seat) => {
        const free = seatAvailable(seat, now),
          checked = picked.includes(seat.id) && free;
        return (
          <Button
            unstyled
            key={seat.id}
            aria-label={
              "Row " +
              seat.seatRow +
              ", seat " +
              seat.seatNumber +
              ", " +
              (free ? "Available" : enumLabel(seat.status))
            }
            aria-pressed={checked}
            className={`rounded-md border-0 border-b-[3px] border-solid border-legacy-seat-edge px-[3px] py-2.5 font-extrabold cursor-pointer disabled:cursor-not-allowed enabled:hover:brightness-[.93] ${seatColor(checked, free, seat.status)}`}
            disabled={!free || disabled}
            onClick={() => onToggle(seat)}
          >
            {seat.seatRow}-{seat.seatNumber}
          </Button>
        );
      })}
    </div>
  );
}
