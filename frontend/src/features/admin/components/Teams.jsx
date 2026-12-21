import { NativeSelect } from "../../../shared/ui/controls.jsx";
import { cardStyle } from "../../../shared/ui/card.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { teamsPath } from "../../matches/api/matchService.js";
import { stadiumsPath, assignStadium } from "../api/adminService.js";
import { Button } from "../../../shared/ui/button.jsx";
import { useState } from "react";

export function Teams() {
  const teams = useData(teamsPath, { all: true }),
    stadiums = useData(stadiumsPath, { all: true }),
    action = useAction();
  const [notice, setNotice] = useState("");
  const ready = list(teams.data).length > 0 && list(stadiums.data).length > 0;
  return (
    <section className={cardStyle}>
      <h2>Assign a stadium to a team</h2>
      <p>
        Assigning a team stadium does not replace an existing match venue. Sync and
        refresh matches to check missing venues.
      </p>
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
        onChange={() => setNotice("")}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready || action.busy) return;
          setNotice("");
          const d = Object.fromEntries(new FormData(e.currentTarget));
          action.run(async () => {
            await assignStadium(d.teamId, {
              stadiumId: Number(d.stadiumId),
            });
            setNotice("Stadium assigned.");
            teams.refresh();
          });
        }}
      >
        <label>
          Team
          <NativeSelect
            name="teamId"
            required
            disabled={action.busy || !list(teams.data).length}
          >
            <option value="">Select</option>
            {list(teams.data).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.stadiumName || "No stadium"}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          Stadium
          <NativeSelect
            name="stadiumId"
            required
            disabled={action.busy || !list(stadiums.data).length}
          >
            <option value="">Select</option>
            {list(stadiums.data).map((stadium) => (
              <option key={stadium.id} value={stadium.id}>
                {[stadium.name, stadium.city, stadium.country]
                  .filter(Boolean)
                  .join(" · ")}
              </option>
            ))}
          </NativeSelect>
        </label>
        <Button busy={action.busy} disabled={!ready}>
          Assign
        </Button>
      </form>
      <ActionError action={action} />
    </section>
  );
}
