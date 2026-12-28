import { useId, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Input } from "../../../shared/ui/controls.jsx";
import { Button } from "../../../shared/ui/button.jsx";
import { cn } from "../../../shared/lib/utils.js";

const monthTitle = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const fullDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

// Use calendar parts directly so a local date never crosses a UTC day boundary.
function isoDay(day) {
  return [
    String(day.getFullYear()).padStart(4, "0"),
    String(day.getMonth() + 1).padStart(2, "0"),
    String(day.getDate()).padStart(2, "0"),
  ].join("-");
}

export function DateInput({ label, name, defaultValue }) {
  const id = useId();
  const input = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const reduced = useReducedMotion();
  const [cursor, setCursor] = useState(null);
  const [selectedValue, setSelectedValue] = useState(defaultValue);
  const displayDate = new Date(selectedValue + "T00:00:00");
  const [above, setAbove] = useState(false);
  const today = new Date();
  const year = cursor?.getFullYear();
  const month = cursor?.getMonth();
  const offset = cursor ? (new Date(year, month, 1).getDay() + 6) % 7 : 0;
  const count = cursor ? new Date(year, month + 1, 0).getDate() : 0;

  useLayoutEffect(() => {
    if (!cursor) return;
    panel.current?.querySelector('[data-current="true"]')?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [cursor]);

  function open() {
    setSelectedValue(input.current.value);
    const rect = input.current.getBoundingClientRect();
    setAbove(
      window.innerHeight - rect.bottom < 390 &&
        rect.top > window.innerHeight - rect.bottom,
    );
    setCursor(input.current.value ? new Date(input.current.value + "T00:00:00") : today);
  }
  function close() {
    setCursor(null);
    trigger.current.focus();
  }
  function choose(value) {
    input.current.value = value;
    setSelectedValue(input.current.value);
    close();
  }
  function changeMonth(step) {
    const last = new Date(year, month + step + 1, 0).getDate();
    setCursor(new Date(year, month + step, Math.min(last, cursor.getDate())));
  }
  function move(event) {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (delta) setCursor(new Date(year, month, cursor.getDate() + delta));
    else if (event.key === "PageUp" || event.key === "PageDown")
      changeMonth(event.key === "PageUp" ? -1 : 1);
    else return;
    event.preventDefault();
  }
  return (
    <div
      className="relative min-w-0 text-meta"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setCursor(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && cursor) {
          event.preventDefault();
          close();
        }
      }}
    >
      <label htmlFor={id} className="mt-0 mb-label">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          ref={input}
          type="date"
          name={name}
          defaultValue={defaultValue}
          className="peer pr-10 not-focus:text-transparent [&::-webkit-calendar-picker-indicator]:hidden"
          onChange={(event) => setSelectedValue(event.target.value)}
          onFocus={() => setCursor(null)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && event.altKey) {
              event.preventDefault();
              open();
            }
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 right-10 flex items-center truncate text-(length:--fp-entry-size) peer-focus:hidden"
        >
          {Number.isFinite(displayDate.getTime()) ? (
            shortDate.format(displayDate)
          ) : (
            <span className="text-muted-foreground">Select date</span>
          )}
        </span>
        <Button
          unstyled
          type="button"
          ref={trigger}
          aria-label={"Choose " + label.toLowerCase() + " date"}
          aria-expanded={!!cursor}
          aria-haspopup="dialog"
          aria-controls={cursor ? id + "-calendar" : undefined}
          className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center rounded-control text-ink-soft hover:text-ink aria-expanded:text-ink motion-safe:transition motion-safe:active:scale-90"
          onClick={() => (cursor ? close() : open())}
        >
          <CalendarDays size={16} aria-hidden="true" />
        </Button>
        <AnimatePresence>
          {cursor && (
            <motion.div
              id={id + "-calendar"}
              role="dialog"
              aria-label={label + " date"}
              ref={panel}
              initial={{ opacity: 0, y: reduced ? 0 : above ? 4 : -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, pointerEvents: "none" }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className={cn(
                "absolute z-50 scroll-my-2 max-h-[calc(100dvh-1rem)] overflow-y-auto w-80 max-w-[calc(100vw-2rem)] rounded-panel border border-divider bg-popover p-3 shadow-overlay right-0",
                name === "from" && "max-tablet:left-0",
                above ? "bottom-full mb-1" : "top-full mt-1",
              )}
              onMouseDown={(event) => event.preventDefault()}
            >
              <div className="flex items-center justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Previous month"
                  onClick={() => changeMonth(-1)}
                >
                  <ChevronLeft />
                </Button>
                <strong aria-live="polite">{monthTitle.format(cursor)}</strong>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Next month"
                  onClick={() => changeMonth(1)}
                >
                  <ChevronRight />
                </Button>
              </div>
              <div className="grid grid-cols-7 text-center" onKeyDown={move}>
                {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((day) => (
                  <span key={day} className="py-2 text-ink-soft">
                    {day}
                  </span>
                ))}
                {Array.from({ length: count }, (_, index) => {
                  const day = new Date(year, month, index + 1);
                  const value = isoDay(day);
                  const current = day.getDate() === cursor.getDate();
                  const selected = value === selectedValue;
                  return (
                    <Button
                      unstyled
                      type="button"
                      key={index}
                      style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
                      data-current={current}
                      tabIndex={current ? 0 : -1}
                      aria-label={fullDate.format(day)}
                      aria-pressed={selected}
                      aria-current={value === isoDay(today) ? "date" : undefined}
                      className={cn(
                        "h-9 cursor-pointer rounded-control motion-safe:transition motion-safe:active:scale-95 aria-[current=date]:font-bold",
                        selected ? "bg-ink text-canvas" : "hover:bg-soft focus:bg-soft",
                      )}
                      onClick={() => choose(value)}
                    >
                      {index + 1}
                    </Button>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-end gap-2 border-t border-divider pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => choose("")}
                >
                  Clear
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => choose(isoDay(today))}
                >
                  Today
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
