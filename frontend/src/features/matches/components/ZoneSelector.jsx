import { money } from "../../../shared/lib/formatters.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { Button } from "../../../shared/ui/button.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { zoneColor } from "./Stadium.jsx";
export function ZoneSelector({
  zones,
  stands,
  selectedZone,
  busy,
  onChange,
  onHighlight,
  highlight,
}) {
  return (
    <Card as="aside" className="min-[801px]:col-start-2 min-[801px]:row-start-1">
      <h2>Stands</h2>
      <Status
        state={zones}
        showStale
        layout="compact"
        subject="stands"
        empty="No stands are available for this match."
      />
      <div className="grid gap-2">
        {stands.map((stand, index) => {
          const selected = stand.zoneId === selectedZone;
          return (
            <Button
              unstyled
              type="button"
              key={stand.zoneId}
              aria-pressed={selected}
              disabled={busy}
              onFocus={() => onHighlight(stand.zoneId)}
              onBlur={() => onHighlight(null)}
              onMouseEnter={() => onHighlight(stand.zoneId)}
              onMouseLeave={() => onHighlight(null)}
              onClick={() => onChange(stand.zoneId)}
              className={
                "grid grid-cols-[1fr_auto] items-center gap-1 rounded-control border p-3 text-left text-meta enabled:cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink " +
                (selected ? "border-ink shadow-selection" : "border-divider") +
                (stand.zoneId === highlight ? " bg-soft" : "")
              }
            >
              <span>
                {stand.zoneName} · {money(stand.price)}
              </span>
              <i
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: zoneColor(index) }}
              />
              <span className="text-legend text-ink-soft">
                {stand.availableSeats} open
                {stand.totalSeats != null && " of " + stand.totalSeats}
              </span>
            </Button>
          );
        })}
      </div>
    </Card>
  );
}
