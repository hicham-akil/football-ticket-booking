import { cardStyle } from "../../ui/card.js";
import { money, date, matchName } from "../../../utils/formatters.js";

export function Listing({ v, children }) {
  return (
    <article className={cardStyle}>
      <span className="text-[12px] text-gold font-extrabold tracking-[0.7px]">
        {v.status}
      </span>
      <h3>{matchName(v)}</h3>
      <p>
        {date(v.kickoffAt)} · {v.zoneName} · {v.seatRow}/{v.seatNumber}
      </p>
      <strong>{money(v.price)}</strong>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </article>
  );
}
