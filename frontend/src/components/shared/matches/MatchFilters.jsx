import { filterStyle } from "../../ui/card.js";
import { list } from "../../../utils/services.js";
import { Button } from "../../ui/button.jsx";

export function MatchFilters({ params, setParams, teams, competitions }) {
  return (
    <form
      className={filterStyle}
      key={params.toString()}
      onSubmit={(e) => {
        e.preventDefault();
        const p = new URLSearchParams();
        for (let [k, v] of new FormData(e.currentTarget)) {
          if (!v) continue;
          if (k === "from") v += "T00:00:00";
          if (k === "to") v += "T23:59:59";
          p.set(k, v);
        }
        setParams(p);
      }}
    >
      <label>
        Team
        <select name="teamId" defaultValue={params.get("teamId") || ""}>
          <option value="">All</option>
          {list(teams.data).map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Competition
        <select
          name="competitionId"
          defaultValue={params.get("competitionId") || ""}
        >
          <option value="">All</option>
          {list(competitions.data).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        From
        <input
          type="date"
          name="from"
          defaultValue={params.get("from")?.slice(0, 10) || ""}
        />
      </label>
      <label>
        To
        <input
          type="date"
          name="to"
          defaultValue={params.get("to")?.slice(0, 10) || ""}
        />
      </label>
      <Button>Filter</Button>
    </form>
  );
}
