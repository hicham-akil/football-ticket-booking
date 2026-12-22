import { Input } from "../../../shared/ui/controls.jsx";
import { FilterForm, FilterOptions } from "../../../shared/ui/Filters.jsx";

export function MatchFilters({ params, setParams, teams, competitions }) {
  return (
    <FilterForm compact params={params} setParams={setParams}>
      <FilterOptions
        label="Team"
        name="teamId"
        value={params.get("teamId")}
        state={teams}
      />
      <FilterOptions
        label="Competition"
        name="competitionId"
        value={params.get("competitionId")}
        state={competitions}
      />
      <label>
        From
        <Input
          type="date"
          name="from"
          defaultValue={params.get("from")?.slice(0, 10) || ""}
        />
      </label>
      <label>
        To
        <Input
          type="date"
          name="to"
          defaultValue={params.get("to")?.slice(0, 10) || ""}
        />
      </label>
    </FilterForm>
  );
}
