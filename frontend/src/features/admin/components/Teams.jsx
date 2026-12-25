import { Field } from "../../../shared/ui/controls.jsx";
import { Select } from "../../../shared/ui/select.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { teamsPath } from "../../matches/api/matchService.js";
import { stadiumsPath, assignStadium } from "../api/adminService.js";
import { Button } from "../../../shared/ui/button.jsx";
import { useState } from "react";

export function Teams() {
  const teams = useData(teamsPath, { all: true }),
    stadiums = useData(stadiumsPath, { all: true }),
    action = useAction(),
    flash = useFlash();
  const [notice, setNotice] = useState("");
  const [teamId, setTeamId] = useState("");
  const [stadiumId, setStadiumId] = useState("");
  const ready = list(teams.data).length > 0 && list(stadiums.data).length > 0;
  return (
    <Card as="section" className="grid max-w-xl gap-4">
      <div>
        <h2>Assign a stadium to a team</h2>
        <p className="text-meta text-muted-foreground">
          Assigning a team stadium does not replace an existing match venue. Sync and
          refresh matches to check missing venues.
        </p>
      </div>
      <Status
        state={teams}
        layout="compact"
        subject="teams"
        empty="No teams are available for assignment."
      />
      <Status
        state={stadiums}
        layout="compact"
        subject="stadiums"
        empty="Add a stadium before assigning a team."
      />
      <Feedback tone="success">{notice}</Feedback>
      <form
        className="grid gap-4"
        onChange={() => setNotice("")}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready || action.busy || !teamId || !stadiumId) return;
          setNotice("");
          action.run(async () => {
            await assignStadium(teamId, {
              stadiumId: Number(stadiumId),
            });
            setNotice("Stadium assigned.");
            flash.success("Team stadium updated.");
            teams.refresh();
          });
        }}
      >
        <Field label="Team">
          <Select
            name="teamId"
            value={teamId}
            onValueChange={(next) => {
              setNotice("");
              setTeamId(next);
            }}
            disabled={action.busy || !list(teams.data).length}
            options={[
              { value: "", label: "Select" },
              ...list(teams.data).map((t) => ({
                value: String(t.id),
                label: `${t.name} · ${t.stadiumName || "No stadium"}`,
              })),
            ]}
          />
        </Field>
        <Field label="Stadium">
          <Select
            name="stadiumId"
            value={stadiumId}
            onValueChange={(next) => {
              setNotice("");
              setStadiumId(next);
            }}
            disabled={action.busy || !list(stadiums.data).length}
            options={[
              { value: "", label: "Select" },
              ...list(stadiums.data).map((stadium) => ({
                value: String(stadium.id),
                label: [stadium.name, stadium.city, stadium.country]
                  .filter(Boolean)
                  .join(" · "),
              })),
            ]}
          />
        </Field>
        <Button className="w-fit" busy={action.busy} disabled={!ready}>
          Assign
        </Button>
      </form>
      <ActionError action={action} />
    </Card>
  );
}
