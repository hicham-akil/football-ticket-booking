import { CalendarDays, MapPin } from "lucide-react";
import { Link, generatePath } from "react-router-dom";
import { MATCH_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { kickoff, enumLabel, money } from "../../../shared/lib/formatters.js";
import { MatchTeams } from "../../../shared/ui/MatchTeams.jsx";
import { bookingOpen, primaryBookingOpen } from "../../../shared/lib/rules.js";
import { buttonVariants } from "../../../shared/ui/button.jsx";
import { CountryFlag } from "../../../shared/ui/CountryFlag.jsx";

export function FixtureRow({ match, featured }) {
  const open = primaryBookingOpen(match);
  return (
    <article
      className={
        "grid grid-cols-[170px_minmax(0,1fr)_200px_auto] items-center gap-4 px-5 py-4.5 text-meta max-desktop:grid-cols-2 max-tablet:grid-cols-1 max-tablet:gap-3 " +
        (featured ? "bg-featured" : "bg-canvas")
      }
    >
      <div>
        <p className="flex items-start gap-2 font-semibold">
          <CalendarDays size={16} className="shrink-0" />
          {kickoff(match.kickoffAt)}
        </p>
        <span className="ml-6 text-ink-soft">{match.competitionName}</span>
      </div>
      <div className="max-desktop:order-first max-desktop:col-span-full">
        <MatchTeams match={match} />
      </div>
      <div>
        <p className="flex items-center gap-1.5 text-ink-soft">
          {match.flagKey ? (
            <CountryFlag flagKey={match.flagKey} />
          ) : (
            <MapPin size={16} className="shrink-0" />
          )}
          <span>
            {[match.stadiumName, match.stadiumCity].filter(Boolean).join(" · ")}
          </span>
        </p>
        <span
          className={
            "ml-5 text-legend font-medium " + (open ? "text-success" : "text-ink-soft")
          }
        >
          {open
            ? "Booking open"
            : match.salesPaused
              ? "Sales paused"
              : bookingOpen(match)
                ? "No seats available"
                : enumLabel(match.status)}
          {open && Number.isInteger(match.availableSeats) && (
            <>
              {" "}
              · {match.availableSeats} {match.availableSeats === 1 ? "seat" : "seats"}{" "}
              available
            </>
          )}
          {open && match.fromPrice != null && <> · From {money(match.fromPrice)}</>}
        </span>
      </div>
      <Link
        className={buttonVariants() + " max-desktop:col-span-full"}
        to={generatePath(MATCH_DETAILS_ROUTE, { id: match.id })}
      >
        View match
      </Link>
    </article>
  );
}
