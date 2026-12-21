import React from "react";
import { Link, generatePath } from "react-router-dom";
import { MATCH_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { date, enumLabel, matchName } from "../../../shared/lib/formatters.js";
import { MatchTeams } from "./MatchTeams.jsx";
import { bookingOpen } from "../../../shared/lib/rules.js";
import { cardLabelStyle, surface } from "../../../shared/ui/card.js";
import { buttonStyle } from "../../../shared/ui/button.jsx";

export function MatchCard({ match }) {
  return (
    <article
      className={`${surface} my-3 overflow-hidden p-[18px] [&_h2]:text-[21px] [&_h2]:leading-[1.25] [&_p]:text-muted [&_p]:text-[14px]`}
    >
      <div className="-mx-[18px] -mt-[18px] mb-[18px] flex h-[145px] items-center justify-center gap-[15px] text-white [background:linear-gradient(120deg,#161616bb,#5b482c66),url('/stadium.svg')_center/cover] [&_span]:text-[42px]">
        <MatchTeams match={match} />
      </div>
      <span className={cardLabelStyle}>{match.competitionName}</span>
      <h2>{matchName(match)}</h2>
      <p>{date(match.kickoffAt)}</p>
      <p>
        {match.stadiumName} · {match.stadiumCity}
      </p>
      <p>{bookingOpen(match) ? "Booking open" : enumLabel(match.status)}</p>
      <Link
        className={buttonStyle(false, "card")}
        to={generatePath(MATCH_DETAILS_ROUTE, { id: match.id })}
      >
        View match
      </Link>
    </article>
  );
}
