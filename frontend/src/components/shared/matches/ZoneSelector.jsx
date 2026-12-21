import { cardStyle } from "../../ui/card.js";
import { list } from "../../../utils/services.js";
import { money } from "../../../utils/formatters.js";
import { Status } from "../Status.jsx";
import { Button } from "../../ui/button.jsx";

export function ZoneSelector({ zones, selectedZone, busy, onChange }) {
  return (
    <aside className={cardStyle}>
      <h2>Stands</h2>
      <Status state={zones} />
      {list(zones.data).map((v) => (
        <Button
          secondary={selectedZone !== v.zoneId}
          zone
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
