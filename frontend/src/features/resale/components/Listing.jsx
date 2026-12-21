import { cardLabelStyle, cardStyle } from "../../../shared/ui/card.jsx";
import { money, date, enumLabel, matchName } from "../../../shared/lib/formatters.js";

export function Listing({ v, children }) {
  return (
    <article className={cardStyle}>
      <span className={cardLabelStyle}>{enumLabel(v.status)}</span>
      <h3>{matchName(v)}</h3>
      <p>
        {date(v.kickoffAt)} · {v.zoneName} · {v.seatRow}/{v.seatNumber}
      </p>
      <strong>{money(v.price)}</strong>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </article>
  );
}
