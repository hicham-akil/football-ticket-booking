import { cardStyle } from "../../../shared/ui/card.js";
import { useState } from "react";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { date, enumLabel, matchName } from "../../../shared/lib/formatters.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { Pagination } from "../../../shared/ui/pagination.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { matchesPath } from "../../matches/api/matchService.js";
import { unpublishMatch, updateMatchStatus, syncMatches } from "../api/adminService.js";
import { PublishForm } from "./PublishForm.jsx";
import { Button } from "../../../shared/ui/button.jsx";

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
  const selected = list(s.data).find(
    (m) => selectedId != null && m.id === selectedId && !m.published,
  );
  const a = useAction();
  return (
    <section className={cardStyle}>
      <h2>Imported matches</h2>
      <Button
        disabled={a.busy}
        onClick={() =>
          a.run(async () => {
            setNotice("");
            await syncMatches();
            setNotice("Sync requested. Refresh in a few moments.");
            s.refresh();
          })
        }
      >
        Sync football data
      </Button>
      {!s.error && (
        <Button secondary disabled={s.loading || a.busy} onClick={s.refresh}>
          Refresh
        </Button>
      )}
      <Feedback tone="success">{notice}</Feedback>
      <label>
        Publication status
        <select
          value={String(published)}
          onChange={(e) => {
            setNotice("");
            setPublished(e.target.value === "true");
            setPage(0);
            setSelectedId(null);
          }}
        >
          <option value="false">Unpublished</option>
          <option value="true">Published</option>
        </select>
      </label>
      <Status
        state={s}
        subject="matches"
        showStale
        empty="No matches with this publication status."
      />
      <ActionError action={a} />
      {list(s.data ?? s.stale).map((m) => (
        <article className={cardStyle} key={m.id}>
          <h3>{matchName(m)}</h3>
          <p>
            {date(m.kickoffAt)} · {m.stadiumName || "Stadium not set"}
          </p>
          <form
            key={m.status}
            onSubmit={(e) => {
              e.preventDefault();
              if (!s.data || a.busy) return;
              const status = new FormData(e.currentTarget).get("status");
              a.run(async () => {
                setNotice("");
                await updateMatchStatus(m.id, status);
                setNotice("Match status updated.");
                s.refresh();
              });
            }}
          >
            <label>
              Status
              <select name="status" defaultValue={m.status} disabled={a.busy || !s.data}>
                {statuses.map((x) => (
                  <option key={x} value={x}>
                    {enumLabel(x)}
                  </option>
                ))}
              </select>
            </label>
            <Button disabled={a.busy || !s.data}>Update</Button>
          </form>
          {m.published ? (
            <Button
              secondary
              disabled={a.busy || !s.data}
              onClick={() => {
                if (confirm("Unpublish this match?"))
                  a.run(async () => {
                    setNotice("");
                    await unpublishMatch(m.id);
                    setNotice("Match unpublished.");
                    s.refresh();
                  });
              }}
            >
              Unpublish
            </Button>
          ) : (
            <Button
              disabled={a.busy || !s.data}
              onClick={() => {
                setNotice("");
                setSelectedId(m.id);
              }}
            >
              Set prices
            </Button>
          )}
        </article>
      ))}
      <Pagination data={s.data} page={page} setPage={setPage} />
      {selected && (
        <PublishForm
          key={selected.id}
          match={selected}
          onDone={() => {
            setNotice("Match published.");
            setSelectedId(null);
            s.refresh();
          }}
        />
      )}
    </section>
  );
}
