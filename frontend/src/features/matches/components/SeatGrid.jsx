import { Ban, Check, LockKeyhole, X } from "lucide-react";
import { Button } from "../../../shared/ui/button.jsx";
import { money } from "../../../shared/lib/formatters.js";
import { seatAvailable } from "../../../shared/lib/rules.js";
const states = {
  available: [
    "border-divider bg-canvas text-ink enabled:hover:border-ink",
    null,
    "Available",
  ],
  selected: ["border-primary bg-primary text-primary-foreground", Check, "Selected"],
  reserved: [
    "border-success bg-success-soft text-success",
    LockKeyhole,
    "Your reservation",
  ],
  unavailable: ["border-divider bg-soft text-ink-soft", X, "Unavailable"],
  held: [
    "border-dashed border-warning/60 bg-warning-soft text-warning",
    LockKeyhole,
    "Temporarily held",
  ],
  sold: ["border-divider bg-soft text-ink-soft", Ban, "Sold"],
};
export function SeatGrid({
  available,
  now,
  picked,
  reserved = [],
  limit,
  disabled,
  onToggle,
}) {
  const rows = new Map();
  for (const seat of available) {
    if (!rows.has(seat.seatRow)) rows.set(seat.seatRow, []);
    rows.get(seat.seatRow).push(seat);
  }
  return (
    <>
      <div
        role="group"
        aria-label="Seat availability key"
        className="my-4 flex flex-wrap justify-center gap-x-3 gap-y-2 text-legend text-ink-soft"
      >
        {Object.entries(states).map(([key, [color, Icon, label]]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              className={
                "inline-grid size-4 shrink-0 place-items-center rounded-full border " +
                color
              }
            >
              {Icon && <Icon size={11} strokeWidth={2.5} aria-hidden="true" />}
            </span>
            {label}
          </span>
        ))}
      </div>
      <div className="grid gap-1.5">
        {Array.from(rows, ([row, seats]) => (
          <div
            key={row}
            role="group"
            aria-label={"Row " + row}
            className="grid grid-cols-[minmax(1.25rem,auto)_1fr] gap-2"
          >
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
                      ? reserved.includes(seat.id)
                        ? "reserved"
                        : "held"
                      : seat.status === "SOLD"
                        ? "sold"
                        : "unavailable";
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
                      states[state][2] +
                      (free ? ", " + money(seat.price) : "")
                    }
                    aria-pressed={selected}
                    disabled={!free || disabled || (!selected && picked.length >= limit)}
                    onKeyDown={(event) => {
                      const controls = Array.from(
                        event.currentTarget.parentElement.querySelectorAll(
                          "button:enabled",
                        ),
                      );
                      const index = controls.indexOf(event.currentTarget);
                      const destination = {
                        ArrowLeft: index - 1,
                        ArrowRight: index + 1,
                        Home: 0,
                        End: controls.length - 1,
                      }[event.key];
                      if (controls[destination]) {
                        event.preventDefault();
                        controls[destination].focus();
                      }
                    }}
                    onClick={() => onToggle(seat)}
                    className={
                      "flex min-h-(--fp-control-height) items-center justify-center gap-0.5 rounded-badge border text-legend font-semibold enabled:cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink " +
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
