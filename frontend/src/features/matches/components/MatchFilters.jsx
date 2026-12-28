import { Input, Field } from "../../../shared/ui/controls.jsx";
import { DateInput } from "./DateInput.jsx";
import { FilterForm, FilterOptions } from "../../../shared/ui/Filters.jsx";

export function MatchFilters({ params, setParams, teams, competitions }) {
  return (
    <FilterForm compact params={params} setParams={setParams}>
      <div className="col-span-full grid grid-cols-1 gap-3 items-center min-[801px]:grid-cols-[2fr_1fr_auto_auto]">
        <Field label="Search matches">
          <Input
            name="search"
            type="search"
            maxLength={120}
            placeholder="Team, competition, city or stadium"
            defaultValue={params.get("search") || ""}
          />
        </Field>
        <Field label="Maximum price (DH)">
          <Input
            name="maxPrice"
            type="number"
            min="0"
            step="0.01"
            defaultValue={params.get("maxPrice") || ""}
          />
        </Field>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="availableOnly"
            value="true"
            defaultChecked={params.get("availableOnly") === "true"}
          />
          Available seats only
        </label>
        <button
          type="button"
          className="text-meta underline"
          onClick={() => setParams({})}
        >
          Clear filters
        </button>
      </div>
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
