import { useData } from "../../../shared/hooks/useData.js";
import { matchPath } from "../../matches/api/matchService.js";
import { kickoff, matchName } from "../../../shared/lib/formatters.js";
import { Status } from "../../../shared/ui/Status.jsx";

export function CheckoutMatch({ matchId, order }) {
  const state = useData(
    order?.stadiumName && order?.competitionName ? null : matchPath(matchId),
    { publicOnly: true },
  );
  const match = state.data ?? state.stale ?? order;
  return (
    <div className="grid gap-1">
      {match && (
        <>
          <h2>{matchName(match)}</h2>
          <p>
            {[match.competitionName, kickoff(match.kickoffAt)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="text-meta text-ink-soft">
            {[match.stadiumName, match.stadiumCity].filter(Boolean).join(" · ")}
          </p>
        </>
      )}
      {!match && <Status state={state} subject="match details" />}
    </div>
  );
}
