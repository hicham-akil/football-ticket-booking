import { cardStyle } from "../../ui/card.js";
import { list } from "../../../utils/services.js";
import { useData } from "../../../hooks/useData.js";
import { Status } from "../Status.jsx";
import { useAction } from "../../../hooks/useAction.js";
import { ActionError } from "../ActionError.jsx";
import { teamsPath } from "../../../utils/services/matchService.js";
import {
  stadiumsPath,
  assignStadium,
} from "../../../utils/services/adminService.js";
import { Button } from "../../ui/button.jsx";

export function Teams() {
  const teams = useData(teamsPath, { all: true }),
    stadiums = useData(stadiumsPath, { all: true }),
    a = useAction();
  return (
    <section className={cardStyle}>
      <h2>Assign a stadium to a team</h2>
      <Status state={teams} />
      <Status state={stadiums} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget));
          a.run(async () => {
            await assignStadium(d.teamId, {
              stadiumId: Number(d.stadiumId),
            });
            teams.refresh();
          });
        }}
      >
        <label>
          Team
          <select name="teamId" required>
            <option value="">Select</option>
            {list(teams.data).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.stadiumName || "No stadium"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Stadium
          <select name="stadiumId" required>
            <option value="">Select</option>
            {list(stadiums.data).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <Button disabled={a.busy}>Assign</Button>
      </form>
      <ActionError action={a} />
    </section>
  );
}
