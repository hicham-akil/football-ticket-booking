import { enumLabel } from "../../../shared/lib/formatters.js";
import { seatAvailable } from "../../../shared/lib/rules.js";

function seatColor(selected, free, status) {
  if (selected) return "bg-selected text-white disabled:opacity-50";
  if (!free && status === "LOCKED") return "bg-held text-[#302600] disabled:opacity-80";
  if (!free && status === "SOLD") return "bg-sold text-white disabled:opacity-80";
  return "bg-available text-[#082713] disabled:opacity-80";
}

export function SeatGrid({ available, now, picked, disabled, onToggle }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(62px,1fr))] gap-2">
      {available.map((s) => {
        const free = seatAvailable(s, now),
          checked = picked.includes(s.id) && free;
        return (
          <button
            key={s.id}
            aria-label={
              "Row " +
              s.seatRow +
              ", seat " +
              s.seatNumber +
              ", " +
              (free ? "Available" : enumLabel(s.status))
            }
            aria-pressed={checked}
            className={`rounded-md border-0 border-b-[3px] border-solid border-[#00000014] px-[3px] py-2.5 font-extrabold cursor-pointer disabled:cursor-not-allowed enabled:hover:brightness-[.93] ${seatColor(checked, free, s.status)}`}
            disabled={!free || disabled}
            onClick={() => onToggle(s)}
          >
            {s.seatRow}-{s.seatNumber}
          </button>
        );
      })}
    </div>
  );
}
