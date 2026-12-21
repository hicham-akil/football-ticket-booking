import { filterStyle } from "../../ui/card.js";
import { list } from "../../../utils/services.js";
import { matchName } from "../../../utils/formatters.js";
import { Button } from "../../ui/button.jsx";

export function ResaleFilters({ search, setSearch, matches }) {
  return (
    <form
      className={filterStyle}
      key={search.toString()}
      onSubmit={(e) => {
        e.preventDefault();
        const q = new URLSearchParams();
        for (const [k, v] of new FormData(e.currentTarget)) if (v) q.set(k, v);
        setSearch(q);
      }}
    >
      <label>
        Match
        <select name="matchId" defaultValue={search.get("matchId") || ""}>
          <option value="">All</option>
          {list(matches.data).map((m) => (
            <option key={m.id} value={m.id}>
              {matchName(m)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Minimum price
        <input
          name="minPrice"
          type="number"
          min="0"
          step=".01"
          defaultValue={search.get("minPrice") || ""}
        />
      </label>
      <label>
        Maximum price
        <input
          name="maxPrice"
          type="number"
          min="0"
          step=".01"
          defaultValue={search.get("maxPrice") || ""}
        />
      </label>
      <Button>Filter</Button>
    </form>
  );
}
