import { Search } from "lucide-react";
import { Select } from "../../../shared/ui/select.jsx";
import { Field, Input } from "../../../shared/ui/controls.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { MatchTeams } from "../../../shared/ui/MatchTeams.jsx";
import { useState } from "react";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { date, enumLabel } from "../../../shared/lib/formatters.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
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
const PAGE_SIZE = 10;

export function MatchesAdmin() {
  const [published, setPublished] = useState(false),
    [statusFilter, setStatusFilter] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0),
    [selectedId, setSelectedId] = useState(null),
    [notice, setNotice] = useState("");
  const filtering = Boolean(statusFilter || search.trim());
  const matchesState = useData(
    filtering
      ? matchesPath(`published=${published}`)
      : matchesPath(`published=${published}&page=${page}&size=${PAGE_SIZE}`),
    filtering ? { all: true } : undefined,
  );
  const selected = list(matchesState.data).find(
    (match) => selectedId != null && match.id === selectedId && !match.published,
  );
  const action = useAction();
  const flash = useFlash();
  const filteredMatches = list(matchesState.data ?? matchesState.stale).filter(
    (match) => {
      if (statusFilter && match.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return [match.homeTeamName, match.awayTeamName, match.stadiumName]
        .filter(Boolean)
        .some((val) => val.toLowerCase().includes(q));
    },
  );
  const totalPages = filtering
    ? Math.max(1, Math.ceil(filteredMatches.length / PAGE_SIZE))
    : (matchesState.data?.totalPages ?? 1);
  const safePage = filtering ? Math.min(page, totalPages - 1) : page;
  const visibleMatches = filtering
    ? filteredMatches.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE)
    : filteredMatches;
  const paginationData = filtering
    ? matchesState.data
      ? { totalPages, last: safePage >= totalPages - 1 }
      : undefined
    : matchesState.data;
  return (
    <div className="grid gap-5">
      <Card as="section" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0">Imported matches</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={action.busy}
              onClick={() =>
                action.run(async () => {
                  setNotice("");
                  await syncMatches();
                  setNotice("Sync requested. Refresh in a few moments.");
                  flash.info("Football data sync started.");
                  matchesState.refresh();
                })
              }
            >
              Sync football data
            </Button>
            {!matchesState.error && (
              <Button
                variant="outline"
                disabled={matchesState.loading || action.busy}
                onClick={matchesState.refresh}
              >
                Refresh
              </Button>
            )}
          </div>
        </div>
        <Feedback tone="success">{notice}</Feedback>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Publication status">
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
          <Field label="Match status">
            <Select
              value={statusFilter}
              onValueChange={(next) => {
                setStatusFilter(next);
                setPage(0);
              }}
              options={[
                { value: "", label: "All" },
                ...statuses.map((x) => ({ value: x, label: enumLabel(x) })),
              ]}
            />
          </Field>
          <Field label="Search">
            <div className="relative">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={search}
                placeholder="Team or stadium…"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                className="pl-9"
              />
            </div>
          </Field>
        </div>
        <Status
          state={matchesState}
          subject="matches"
          showStale
          empty="No matches with this publication status."
        />
        <ActionError action={action} />
        <div className="grid gap-3">
          {visibleMatches.map((match) => (
            <article
              className="grid gap-3 rounded-panel border border-divider bg-canvas p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              key={match.id}
            >
              <div className="grid gap-1">
                <MatchTeams match={match} />
                <p className="text-center text-legend text-muted-foreground">
                  {date(match.kickoffAt)} · {match.stadiumName || "Stadium not set"}
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <form
                  key={match.status}
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!matchesState.data || action.busy) return;
                    const status = new FormData(e.currentTarget).get("status");
                    action.run(async () => {
                      setNotice("");
                      await updateMatchStatus(match.id, status);
                      setNotice("Match status updated.");
                      flash.success("Match status saved.");
                      matchesState.refresh();
                    });
                  }}
                >
                  <Field label="Status" className="w-44">
                    <Select
                      name="status"
                      defaultValue={match.status}
                      disabled={action.busy || !matchesState.data}
                      options={statuses.map((x) => ({ value: x, label: enumLabel(x) }))}
                    />
                  </Field>
                  <Button variant="outline" disabled={action.busy || !matchesState.data}>
                    Update
                  </Button>
                </form>
                {match.published ? (
                  <Button
                    variant="outline"
                    disabled={action.busy || !matchesState.data}
                    onClick={() => {
                      if (confirm("Unpublish this match?"))
                        action.run(async () => {
                          setNotice("");
                          await unpublishMatch(match.id);
                          setNotice("Match unpublished.");
                          flash.info("Match removed from public catalogue.");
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
              </div>
            </article>
          ))}
        </div>
        {filtering && !matchesState.loading && visibleMatches.length === 0 && (
          <p role="status" className="py-6 text-center text-meta text-muted-foreground">
            No matches match these filters.
          </p>
        )}
        <PaginationBar data={paginationData} page={safePage} setPage={setPage} />
      </Card>
      {selected && (
        <PublishForm
          key={selected.id}
          match={selected}
          onDone={() => {
            setNotice("Match published.");
            flash.success("Match published and seats generated.");
            setSelectedId(null);
            matchesState.refresh();
          }}
        />
      )}
    </div>
  );
}
