import { TeamCrest } from "../../../shared/ui/TeamCrest.jsx";
import { useState } from "react";
import { useData } from "../../../shared/hooks/useData.js";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { Button } from "../../../shared/ui/button.jsx";
import { Input, Field } from "../../../shared/ui/controls.jsx";
import { Select } from "../../../shared/ui/select.jsx";
import { Status } from "../../../shared/ui/Status.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { popularityPath, savePopularity } from "../api/adminService.js";

const labels = ["Local", "Regional", "Established", "International", "Global"];

export function TeamPopularity() {
  const state = useData(popularityPath);
  const [search, setSearch] = useState("");
  const [league, setLeague] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [teamId, setTeam] = useState("");
  const action = useAction();
  const flash = useFlash();
  const teams = state.data?.teams ?? [];
  const team = teams.find((item) => String(item.id) === teamId);
  const leagues = [...new Set(teams.flatMap((t) => t.leagues ?? []))].sort();
  const results = teams.filter(
    (item) =>
      (!league || item.leagues?.includes(league)) &&
      (!ratingFilter || String(item.rating) === ratingFilter) &&
      item.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const levels = Object.entries(state.data?.factors ?? {}).map(([value, factor]) => ({
    value,
    label:
      value + " · " + labels[Number(value) - 1] + " (" + Number(factor).toFixed(2) + "×)",
  }));
  return (
    <Card as="section" className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2>Team popularity</h2>
        <Button
          variant="outline"
          disabled={action.busy || state.loading}
          onClick={() => {
            action.setError("");
            setTeam("");
            state.refresh();
          }}
        >
          Refresh
        </Button>
      </div>
      <p className="text-meta text-ink-soft">
        Automatic pricing averages the two club multipliers. Changes affect upcoming
        automatic prices only. Manual prices and existing reservations stay unchanged.
      </p>
      <Status state={state} subject="team ratings" />
      {state.data && (
        <>
          <div className="grid items-end gap-3 min-[801px]:grid-cols-[2fr_1fr_1.5fr_auto] [&>label]:m-0">
            <Field label="Find a club">
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teams"
              />
            </Field>
            <Field label="League">
              <Select
                value={league}
                onValueChange={setLeague}
                options={[
                  { value: "", label: "All leagues" },
                  ...leagues.map((name) => ({ value: name, label: name })),
                ]}
              />
            </Field>
            <Field label="Popularity tier">
              <Select
                value={ratingFilter}
                onValueChange={setRatingFilter}
                options={[{ value: "", label: "All tiers" }, ...levels]}
              />
            </Field>
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setLeague("");
                setRatingFilter("");
              }}
            >
              Reset filters
            </Button>
          </div>
          {team && (
            <form
              key={team.id + "-" + team.rating}
              className="flex flex-wrap items-end justify-end gap-3 rounded-panel bg-soft p-4"
              onSubmit={(e) => {
                e.preventDefault();
                const rating = Number(new FormData(e.currentTarget).get("rating"));
                if (rating === team.rating) {
                  setTeam("");
                  return;
                }
                action.run(async () => {
                  const saved = await savePopularity(team.id, {
                    rating,
                    previous: team.rating,
                  });
                  if (saved?.rating !== rating || saved.id !== team.id)
                    throw new Error("Could not confirm this rating. Refresh the list.");
                  flash.success(team.name + " updated to tier " + rating + ".");
                  setTeam("");
                  state.refresh();
                });
              }}
            >
              <Field className="min-w-0 flex-auto" label={"Popularity for " + team.name}>
                <Select
                  name="rating"
                  options={levels}
                  defaultValue={String(team.rating)}
                />
              </Field>
              <Button
                type="button"
                variant="outline"
                disabled={action.busy}
                onClick={() => setTeam("")}
              >
                Cancel
              </Button>
              <Button busy={action.busy}>Save rating</Button>
            </form>
          )}
          <ActionError action={action} />
          {!results.length && <p>No matching clubs.</p>}
          <div className="max-h-[55vh] divide-y divide-divider overflow-auto">
            {results.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center gap-2 py-3">
                <TeamCrest src={row.crestUrl} name={row.name} />
                <div className="mr-auto grid min-w-0 flex-1 basis-36">
                  <strong>{row.name}</strong>
                  <span className="text-meta text-ink-soft">
                    {row.leagues?.join(" · ")}
                  </span>
                </div>
                <span className="text-meta">
                  {levels.find((l) => Number(l.value) === row.rating)?.label}
                </span>
                <Button
                  variant="outline"
                  disabled={action.busy}
                  aria-label={"Edit " + row.name}
                  onClick={() => {
                    action.setError("");
                    setTeam(String(row.id));
                  }}
                >
                  Edit
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
