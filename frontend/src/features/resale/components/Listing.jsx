import { Card } from "../../../shared/ui/card.jsx";
import { StatusBadge } from "../../../shared/ui/badge.jsx";
import { MatchTeams } from "../../../shared/ui/MatchTeams.jsx";
import { seatLabel, money, kickoff } from "../../../shared/lib/formatters.js";

export function Listing({ v, children, status = v.status }) {
  return (
    <Card
      as="article"
      className="flex h-full flex-col items-center gap-2.5 p-5 text-center [overflow-wrap:anywhere]"
    >
      <StatusBadge status={status} />
      <MatchTeams match={v} />
      <p className="text-legend text-muted-foreground">
        {kickoff(v.kickoffAt)} · {seatLabel(v)}
      </p>
      <strong className="text-price font-extrabold tracking-price tabular-nums">
        {money(v.price)}
      </strong>
      {children && (
        <div className="mt-auto flex w-full flex-wrap items-center justify-center gap-2 pt-1">
          {children}
        </div>
      )}
    </Card>
  );
}
