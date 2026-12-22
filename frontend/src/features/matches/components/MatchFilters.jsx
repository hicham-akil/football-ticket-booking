import { DateInput } from "./DateInput.jsx";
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
      <DateInput
        name="from"
        label="From"
        defaultValue={params.get("from")?.slice(0, 10) || ""}
      />
      <DateInput
        name="to"
        label="To"
        defaultValue={params.get("to")?.slice(0, 10) || ""}
      />
    </FilterForm>
  );
}
