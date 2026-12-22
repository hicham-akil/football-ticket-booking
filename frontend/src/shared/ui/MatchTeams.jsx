import { TeamCrest } from "./TeamCrest.jsx";
export function MatchTeams({ match, large = false }) {
  return (
    <span
      className={
        "grid w-full min-w-0 grid-cols-[1fr_auto_1fr] items-center gap-3 max-tablet:gap-1.5 font-semibold " +
        (large ? "text-price tracking-price max-tablet:text-section" : "text-subsection")
      }
    >
      <span className="flex min-w-0 items-center justify-end gap-2 text-right max-[480px]:flex-col-reverse max-[480px]:text-center">
        <span className="min-w-0 [overflow-wrap:anywhere]">{match.homeTeamName}</span>
        <TeamCrest large={large} src={match.homeTeamCrestUrl} name={match.homeTeamName} />
      </span>
      <span className="text-legend font-medium tracking-normal opacity-75">VS</span>
      <span className="flex min-w-0 items-center gap-2 max-[480px]:flex-col max-[480px]:text-center">
        <TeamCrest large={large} src={match.awayTeamCrestUrl} name={match.awayTeamName} />
        <span className="min-w-0 [overflow-wrap:anywhere]">{match.awayTeamName}</span>
      </span>
    </span>
  );
}
