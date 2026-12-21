import { cardStyle } from "../../ui/card.js";
import { useState } from "react";
import { list } from "../../../utils/services.js";
import { useData } from "../../../hooks/useData.js";
import { date, matchName } from "../../../utils/formatters.js";
import { Status } from "../Status.jsx";
import { useAction } from "../../../hooks/useAction.js";
import { Pagination } from "../../ui/pagination.jsx";
import { ActionError } from "../ActionError.jsx";
import { matchesPath } from "../../../utils/services/matchService.js";
import {
  unpublishMatch,
  updateMatchStatus,
  syncMatches,
} from "../../../utils/services/adminService.js";
import { PublishForm } from "./PublishForm.jsx";
import { Button } from "../../ui/button.jsx";

const statuses = [
  "SCHEDULED",
  "TIMED",
  "IN_PLAY",
  "PAUSED",
  "EXTRA_TIME",
  "PENALTY_SHOOTOUT",
  "FINISHED",
  "SUSPENDED",
  "POSTPONED",
  "CANCELLED",
  "AWARDED",
];
export function MatchesAdmin() {
  const [published, setPublished] = useState(false),
    [page, setPage] = useState(0),
    [selectedId, setSelectedId] = useState(null),
    [notice, setNotice] = useState("");
  const s = useData(matchesPath(`published=${published}&page=${page}&size=10`));
  const selected = list(s.data).find((m) => selectedId != null && m.id === selectedId && !m.published);
  const a = useAction();
  return (
    <section className={cardStyle}>
      <h2>Imported matches</h2>
      <Button
        disabled={a.busy}
        onClick={() =>
          a.run(async () => {
            await syncMatches();
            setNotice("Sync requested. Refresh in a few moments.");
            s.refresh();
          })
        }
      >
        Sync football data
      </Button>
      <Button secondary onClick={s.refresh}>
        Refresh
      </Button>
      <p role="status">{notice}</p>
      <label>
        Publication status
        <select
          value={String(published)}
          onChange={(e) => {
            setPublished(e.target.value === "true");
            setPage(0);
            setSelectedId(null);
          }}
        >
          <option value="false">Unpublished</option>
          <option value="true">Published</option>
        </select>
      </label>
      <Status state={s} />
      <ActionError action={a} />
      {list(s.data).map((m) => (
        <article className={cardStyle} key={m.id}>
          <h3>{matchName(m)}</h3>
          <p>
            {date(m.kickoffAt)} · {m.stadiumName || "Stadium not set"}
          </p>
          <form
            key={m.status}
            onSubmit={(e) => {
              e.preventDefault();
              const status = new FormData(e.currentTarget).get("status");
              a.run(async () => {
                await updateMatchStatus(m.id, status);
                s.refresh();
              });
            }}
          >
            <label>
              Status
              <select name="status" defaultValue={m.status}>
                {statuses.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <Button disabled={a.busy}>Update</Button>
          </form>
          {m.published ? (
            <Button
              secondary
              disabled={a.busy}
              onClick={() => {
                if (confirm("Unpublish this match?"))
                  a.run(async () => {
                    await unpublishMatch(m.id);
                    s.refresh();
                  });
              }}
            >
              Unpublish
            </Button>
          ) : (
            <Button onClick={() => setSelectedId(m.id)}>Set prices</Button>
          )}
        </article>
      ))}
      <Pagination data={s.data} page={page} setPage={setPage} />
      {selected && (
        <PublishForm
          key={selected.id}
          match={selected}
          onDone={() => {
            setSelectedId(null);
            s.refresh();
          }}
        />
      )}
    </section>
  );
}
