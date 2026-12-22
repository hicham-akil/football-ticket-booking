import { Select } from "../../../shared/ui/select.jsx";
import { Field, NativeSelect } from "../../../shared/ui/controls.jsx";
import { cardStyle } from "../../../shared/ui/card.jsx";
import { useState } from "react";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { date, enumLabel, matchName } from "../../../shared/lib/formatters.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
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
  const matchesState = useData(
    matchesPath(`published=${published}&page=${page}&size=10`),
  );
  const selected = list(matchesState.data).find(
    (match) => selectedId != null && match.id === selectedId && !match.published,
  );
  const action = useAction();
  return (
    <section className={cardStyle}>
      <h2>Imported matches</h2>
      <Button
        disabled={action.busy}
        onClick={() =>
          action.run(async () => {
            setNotice("");
            await syncMatches();
            setNotice("Sync requested. Refresh in a few moments.");
            matchesState.refresh();
          })
        }
      >
        Sync football data
      </Button>
      {!matchesState.error && (
        <Button
          secondary
          disabled={matchesState.loading || action.busy}
          onClick={matchesState.refresh}
        >
          Refresh
        </Button>
      )}
      <Feedback tone="success">{notice}</Feedback>
      <Field label="Publication status" className="mb-grid max-w-72">
        <Select
          value={String(published)}
          onValueChange={(next) => {
            setNotice("");
            setPublished(next === "true");
            setPage(0);
            setSelectedId(null);
          }}
          options={[
            { value: "false", label: "Unpublished" },
            { value: "true", label: "Published" },
          ]}
        />
      </Field>
      <Status
        state={matchesState}
        subject="matches"
        showStale
        empty="No matches with this publication status."
      />
      <ActionError action={action} />
      {list(matchesState.data ?? matchesState.stale).map((match) => (
        <article className={cardStyle} key={match.id}>
          <h3>{matchName(match)}</h3>
          <p>
            {date(match.kickoffAt)} · {match.stadiumName || "Stadium not set"}
          </p>
          <form
            key={match.status}
            onSubmit={(e) => {
              e.preventDefault();
              if (!matchesState.data || action.busy) return;
              const status = new FormData(e.currentTarget).get("status");
              action.run(async () => {
                setNotice("");
                await updateMatchStatus(match.id, status);
                setNotice("Match status updated.");
                matchesState.refresh();
              });
            }}
          >
            <label>
              Status
              <NativeSelect
                name="status"
                defaultValue={match.status}
                disabled={action.busy || !matchesState.data}
              >
                {statuses.map((x) => (
                  <option key={x} value={x}>
                    {enumLabel(x)}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <Button disabled={action.busy || !matchesState.data}>Update</Button>
          </form>
          {match.published ? (
            <Button
              secondary
              disabled={action.busy || !matchesState.data}
              onClick={() => {
                if (confirm("Unpublish this match?"))
                  action.run(async () => {
                    setNotice("");
                    await unpublishMatch(match.id);
                    setNotice("Match unpublished.");
                    matchesState.refresh();
                  });
              }}
            >
              Unpublish
            </Button>
          ) : (
            <Button
              disabled={action.busy || !matchesState.data}
              onClick={() => {
                setNotice("");
                setSelectedId(match.id);
              }}
            >
              Set prices
            </Button>
          )}
        </article>
      ))}
      <PaginationBar data={matchesState.data} page={page} setPage={setPage} />
      {selected && (
        <PublishForm
          key={selected.id}
          match={selected}
          onDone={() => {
            setNotice("Match published.");
            setSelectedId(null);
            matchesState.refresh();
          }}
        />
      )}
    </section>
  );
}
