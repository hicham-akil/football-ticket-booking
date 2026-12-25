import { Field, Input } from "../../../shared/ui/controls.jsx";
import { FilterForm, FilterOptions } from "../../../shared/ui/Filters.jsx";
import { matchName } from "../../../shared/lib/formatters.js";

export function ResaleFilters({ search, setSearch, matches }) {
  return (
    <FilterForm grid3 params={search} setParams={setSearch}>
      <FilterOptions
        label="Match"
        name="matchId"
        value={search.get("matchId")}
        state={matches}
        optionLabel={matchName}
      />
      <Field label="Minimum price (MAD)">
        <Input
          name="minPrice"
          type="number"
          min="0"
          step=".01"
          defaultValue={search.get("minPrice") || ""}
        />
      </Field>
      <Field label="Maximum price (MAD)">
        <Input
          name="maxPrice"
          type="number"
          min="0"
          step=".01"
          defaultValue={search.get("maxPrice") || ""}
        />
      </Field>
    </FilterForm>
  );
}
