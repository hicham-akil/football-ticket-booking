import { cardStyle } from "../../../shared/ui/card.jsx";
import { list } from "../../../shared/api/services.js";
import { money } from "../../../shared/lib/formatters.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { Button } from "../../../shared/ui/button.jsx";

export function ZoneSelector({ zones, selectedZone, busy, onChange }) {
  return (
    <aside className={cardStyle}>
      <h2>Stands</h2>
      <Status
        state={zones}
        layout="compact"
        subject="stands"
        empty="No stands are available for this match."
      />
      {list(zones.data).map((v) => (
        <Button
          secondary={selectedZone !== v.zoneId}
          zone
          aria-pressed={selectedZone === v.zoneId}
          key={v.zoneId}
          disabled={busy}
          onClick={() => {
            if (v.zoneId === selectedZone) return;
            onChange(v.zoneId);
          }}
        >
          {v.zoneName} · {money(v.price)} · {v.availableSeats} open
        </Button>
      ))}
    </aside>
  );
}
