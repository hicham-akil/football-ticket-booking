import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useNow } from "../../../shared/hooks/useNow.js";
import { before, timestamp } from "../../../shared/lib/rules.js";
import { useConfirmation } from "../../../shared/ui/modal.jsx";
import { BulkPublish } from "./BulkPublish.jsx";
import { Search } from "lucide-react";
import { Select } from "../../../shared/ui/select.jsx";
import { Field, Input } from "../../../shared/ui/controls.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { MatchTeams } from "../../../shared/ui/MatchTeams.jsx";
import { useEffect, useState } from "react";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { date, kickoff, enumLabel } from "../../../shared/lib/formatters.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { matchesPath } from "../../matches/api/matchService.js";
import {
  unpublishMatch,
  updateMatchStatus,
  syncMatches,
  syncProgress,
  changeSales,
} from "../api/adminService.js";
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
  const admin = useAuth().user.role === "ADMIN";
  const now = useNow();
  const [published, setPublished] = useState(false),
    [statusFilter, setStatusFilter] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0),
    [selectedId, setSelectedId] = useState(null),
    [notice, setNotice] = useState("");
  const [upcoming, setUpcoming] = useState("");
  const filtering = Boolean(statusFilter || search.trim());
  const params = new URLSearchParams({ published, page, size: PAGE_SIZE });
  if (upcoming) params.set("from", upcoming);
  if (statusFilter) params.set("status", statusFilter);
  if (search.trim()) params.set("search", search.trim());
  const matchesState = useData(matchesPath(params));
  const selected = list(matchesState.data).find(
    (match) => selectedId != null && match.id === selectedId,
  );
  const action = useAction();
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");
  const refresh = matchesState.refresh;
  useEffect(() => {
    if (!syncing) return;
    const controller = new AbortController();
    let timer;
    async function check() {
      try {
        const progress = await syncProgress(controller.signal);
        if (controller.signal.aborted) return;
        if (progress?.running) {
          timer = setTimeout(check, 4000);
          return;
        }
        if (!progress?.report) throw new Error();
        const { failedCompetitions, matchesUpserted } = progress.report;
        refresh();
        if (progress.report.skippedDueToMissingToken)
          setSyncError(
            "Sync skipped. Configure the football data provider before retrying.",
          );
        else if (failedCompetitions?.length)
          setSyncError(
            "Sync incomplete for " +
              failedCompetitions.join(", ") +
              ". Other updates were kept.",
          );
        else setNotice("Sync complete. Matches updated: " + matchesUpserted + ".");
      } catch {
        if (controller.signal.aborted) return;
        setSyncError(
          "Sync status unavailable. Check again before starting another sync.",
        );
      }
      setSyncing(false);
    }
    check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [syncing, refresh]);
  const [ask, confirmation] = useConfirmation();
  const flash = useFlash();
  const visibleMatches = list(matchesState.data ?? matchesState.stale);
  return (
    <div className="grid gap-5">
      {confirmation}
      <Card as="section" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0">Imported matches</h2>
          <div className="flex flex-wrap items-center gap-2">
            {admin && (
              <Button
                disabled={action.busy || syncing}
                onClick={() =>
                  action.run(async () => {
                    setNotice("");
                    setSyncError("");
                    await syncMatches();
                    setSyncing(true);
                  })
                }
              >
                Sync football data
              </Button>
            )}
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
        {syncing && <p role="status">Updating football data…</p>}
        {syncError && (
          <Feedback tone="warning" timed={false}>
            {syncError}{" "}
            <Button
              variant="outline"
              onClick={() => {
                setSyncError("");
                setSyncing(true);
              }}
            >
              Check sync status
            </Button>
          </Feedback>
        )}
        <Feedback tone="success">{notice}</Feedback>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Publication status">
            <Select
              value={String(published)}
              onValueChange={(next) => {
                setNotice("");
                setUpcoming("");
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
          empty={
            filtering
              ? "No matches match these filters."
              : "No matches with this publication status."
          }
        />
        {!published && (
          <label className="flex items-center gap-2 text-control">
            <input
              type="checkbox"
              checked={!!upcoming}
              disabled={action.busy}
              onChange={(e) => {
                setUpcoming(
                  e.target.checked ? new Date().toISOString().slice(0, 19) : "",
                );
                setPage(0);
                setSelectedId(null);
              }}
            />
            Upcoming only
          </label>
        )}
        <ActionError action={action} />
        {!published && matchesState.data && (
          <BulkPublish
            key={params.toString()}
            matches={visibleMatches}
            action={action}
            onDone={(results) => {
              setSelectedId(null);
              flash.success(
                "Published " +
                  results.length +
                  " matches and generated " +
                  results.reduce((total, r) => total + r.seatsCreated, 0) +
                  " seats.",
              );
              matchesState.refresh();
            }}
          />
        )}
        <div className="grid gap-3">
          {visibleMatches.map((match) => (
            <article
              className="grid gap-3 rounded-panel border border-divider bg-canvas p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              key={match.id}
            >
              <div className="grid gap-1">
                <MatchTeams match={match} />
                <p className="text-center text-legend text-muted-foreground">
                  {kickoff(match.kickoffAt)} · {match.stadiumName || "Stadium not set"}
                </p>
                <p className="text-center text-meta">
                  {match.status === "CANCELLED"
                    ? "Cancelled permanently"
                    : match.published
                      ? match.salesPaused
                        ? "Published · Sales paused"
                        : "Published"
                      : !before(match.kickoffAt, 3, now)
                        ? "Unpublished · Publication closed (3 hours before kickoff)"
                        : !match.stadiumName
                          ? "Unpublished · Stadium required"
                          : match.publicationStatus === "NO_ZONES"
                            ? "Unpublished · Configure stadium zones first"
                            : match.publicationStatus === "INVALID_STATUS"
                              ? "Unpublished · Match must be scheduled or timed"
                              : "Unpublished · Ready for publication until " +
                                date(
                                  new Date(
                                    timestamp(match.kickoffAt) - 10800000,
                                  ).toISOString(),
                                )}
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                {admin && match.status !== "CANCELLED" && (
                  <form
                    key={match.status}
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!matchesState.data || action.busy) return;
                      const status = new FormData(e.currentTarget).get("status");
                      action.run(async () => {
                        if (
                          status === "CANCELLED" &&
                          !(await ask(
                            "Cancel match permanently?",
                            match.homeTeamName +
                              " vs " +
                              match.awayTeamName +
                              " will close for booking and entry. Holds and listings will be released. Unused tickets will be refunded to their current owners at the price paid. This cannot be undone.",
                            "Cancel match",
                            true,
                          ))
                        )
                          return;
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
                    <Button
                      variant="outline"
                      disabled={action.busy || !matchesState.data}
                    >
                      Update
                    </Button>
                  </form>
                )}
                {admin &&
                  match.published &&
                  before(match.kickoffAt, 0, now) &&
                  match.status !== "CANCELLED" && (
                    <Button
                      variant="outline"
                      disabled={action.busy || !matchesState.data}
                      onClick={() =>
                        action.run(async () => {
                          const paused = !match.salesPaused;
                          await changeSales(match.id, paused);
                          flash.info(
                            paused
                              ? "New sales paused. Existing holds can still be paid."
                              : "Sales pause removed. Match eligibility still applies.",
                          );
                          matchesState.refresh();
                        })
                      }
                    >
                      {match.salesPaused ? "Resume sales" : "Pause sales"}
                    </Button>
                  )}
                {admin &&
                  match.published &&
                  before(match.kickoffAt, 0, now) &&
                  match.status !== "CANCELLED" && (
                    <Button
                      variant="outline"
                      disabled={action.busy || !matchesState.data}
                      onClick={async () => {
                        if (
                          await ask(
                            "Unpublish match?",
                            match.homeTeamName +
                              " vs " +
                              match.awayTeamName +
                              " will be removed from the public catalogue. Existing orders stay on record. Republishing requires more than three hours before kickoff.",
                            "Unpublish",
                            true,
                          )
                        )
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
                  )}
                <Button
                  disabled={
                    action.busy ||
                    !matchesState.data ||
                    match.status === "CANCELLED" ||
                    ["NO_ZONES", "NO_STADIUM"].includes(match.publicationStatus)
                  }
                  onClick={() => {
                    setNotice("");
                    setSelectedId(match.id);
                  }}
                >
                  {match.published ? "Edit prices" : "Set prices"}
                </Button>
              </div>
            </article>
          ))}
        </div>
        <PaginationBar data={matchesState.data} page={page} setPage={setPage} />
      </Card>
      <PublishForm
        refreshing={selectedId != null && matchesState.loading}
        match={selected}
        onClose={() => setSelectedId(null)}
        onRefresh={matchesState.refresh}
        onDone={() => {
          setNotice("Match published.");
          flash.success("Match published and seats generated.");
          setSelectedId(null);
          matchesState.refresh();
        }}
      />
    </div>
  );
}
