import { Crest } from "./Crest.jsx";

export function MatchTeams({ match }) {
  return (
    <div className="flex items-center justify-center gap-6 text-gold text-[15px] font-extrabold">
      <Crest src={match.homeTeamCrestUrl} name={match.homeTeamName} />
      <span>VS</span>
      <Crest src={match.awayTeamCrestUrl} name={match.awayTeamName} />
    </div>
  );
}
