import { Check, LockKeyhole, X } from "lucide-react";
import { Button } from "../../../shared/ui/button.jsx";
import { enumLabel } from "../../../shared/lib/formatters.js";
import { seatAvailable } from "../../../shared/lib/rules.js";
const states = {
  available: [
    "border-divider bg-canvas text-ink enabled:hover:border-ink",
    null,
    "Available",
  ],
  selected: ["border-primary bg-primary text-primary-foreground", Check, "Selected"],
  held: [
    "border-dashed border-warning/60 bg-warning-soft text-warning",
    LockKeyhole,
    "Held",
  ],
  sold: ["border-divider bg-soft text-ink-soft/60 line-through", X, "Sold"],
};
export function SeatGrid({ available, now, picked, limit, disabled, onToggle }) {
  const rows = new Map();
  for (const seat of available) {
    if (!rows.has(seat.seatRow)) rows.set(seat.seatRow, []);
    rows.get(seat.seatRow).push(seat);
  }
  return (
    <>
      <div className="my-4 flex flex-wrap justify-center gap-3 text-legend text-ink-soft">
        {Object.entries(states).map(([key, [color, Icon, label]]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              className={"grid size-3.5 place-items-center rounded-full border " + color}
            >
              {Icon && <Icon size={9} />}
            </span>
            {label}
          </span>
        ))}
      </div>
      <div className="grid gap-1.5">
        {Array.from(rows, ([row, seats]) => (
          <div key={row} className="grid grid-cols-[minmax(1.25rem,auto)_1fr] gap-2">
            <b className="pt-2 text-control">{row}</b>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(38px,1fr))] gap-1 max-tablet:grid-cols-[repeat(auto-fit,minmax(44px,1fr))]">
              {seats.map((seat) => {
                const free = seatAvailable(seat, now);
                const selected = free && picked.includes(seat.id);
                const state = selected
                  ? "selected"
                  : free
                    ? "available"
                    : seat.status === "LOCKED"
                      ? "held"
                      : "sold";
                const [color, Icon] = states[state];
                return (
                  <Button
                    unstyled
                    key={seat.id}
                    aria-label={
                      "Row " +
                      row +
                      ", seat " +
                      seat.seatNumber +
                      ", " +
                      (free ? "Available" : enumLabel(seat.status))
                    }
                    aria-pressed={selected}
                    disabled={!free || disabled || (!selected && picked.length >= limit)}
                    onClick={() => onToggle(seat)}
                    className={
                      "flex min-h-(--fp-control-height) items-center justify-center gap-0.5 rounded-badge border text-legend font-semibold enabled:cursor-pointer disabled:cursor-not-allowed " +
                      color
                    }
                  >
                    {Icon && <Icon size={12} aria-hidden="true" />}
                    {seat.seatNumber}
                  </Button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
