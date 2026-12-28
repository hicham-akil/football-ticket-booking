import { useConfirmation } from "../../../shared/ui/modal.jsx";
import { useState } from "react";
import { kickoff, matchName, money } from "../../../shared/lib/formatters.js";
import { before } from "../../../shared/lib/rules.js";
import { Button } from "../../../shared/ui/button.jsx";
import { Feedback } from "../../../shared/ui/Status.jsx";
import { loadTemplate, publishBatch } from "../api/adminService.js";

export function BulkPublish({ matches, action, onDone }) {
  const [ask, confirmation] = useConfirmation();
  const [review, setReview] = useState(null);
  const [selected, setSelected] = useState([]);
  const [warning, setWarning] = useState("");
  const eligible = matches.filter(
    (m) =>
      !m.published &&
      (!m.publicationStatus || m.publicationStatus === "READY") &&
      m.stadiumId &&
      ["SCHEDULED", "TIMED"].includes(m.status) &&
      before(m.kickoffAt, 3),
  );
  const selectable =
    review?.filter(({ match, template }) => template && before(match.kickoffAt, 3)) ?? [];
  const chosen = selectable.filter(({ match }) => selected.includes(match.id));
  const allSelected = selectable.length > 0 && chosen.length === selectable.length;

  function reset() {
    setSelected([]);
    setReview(null);
  }

  function preview() {
    setWarning("");
    reset();
    action.run(async () => {
      const ids = [...new Set(eligible.map((m) => m.stadiumId))];
      const results = await Promise.allSettled(ids.map(loadTemplate));
      setReview(
        eligible.map((match) => {
          const result = results[ids.indexOf(match.stadiumId)];
          return { match, template: result.value, failed: result.status === "rejected" };
        }),
      );
    });
  }

  async function publish() {
    if (
      !chosen.length ||
      !(await ask(
        "Publish selected matches?",
        "Publish " +
          chosen.length +
          " selected matches at the displayed manual template prices? Matches with conflicting overrides must be reviewed individually.",
        "Publish matches",
      ))
    )
      return;
    action.run(async () => {
      try {
        const results = await publishBatch(
          chosen.map(({ match, template }) => ({
            matchId: match.id,
            stadiumId: match.stadiumId,
            kickoffAt: match.kickoffAt,
            revision: template.revision,
          })),
        );
        if (
          !Array.isArray(results) ||
          results.length !== chosen.length ||
          !chosen.every(({ match }) =>
            results.some((r) => r.matchId === match.id && r.seatsCreated > 0),
          )
        ) {
          throw new Error("Unexpected publication result.");
        }
        onDone(results);
      } catch (error) {
        setWarning(
          "Refresh the match list and review prices again before retrying. Check published matches if the response was interrupted.",
        );
        throw error;
      } finally {
        reset();
      }
    });
  }

  return (
    <section className="grid gap-3 rounded-panel border border-divider p-4">
      {confirmation}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          disabled={action.busy || !eligible.length}
          onClick={preview}
        >
          {review ? "Refresh prices" : "Review bulk publication"}
        </Button>
        <p className="text-meta text-muted-foreground">
          {eligible.length} upcoming scheduled matches with stadiums on this page
        </p>
      </div>
      {warning && <Feedback tone="error">{warning}</Feedback>}
      {review && (
        <>
          <p className="text-meta">
            Shared templates set manual prices. Review each stadium and ticket limit.
            Resolve conflicting match overrides individually before publishing the batch.
          </p>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              className="size-4"
              checked={allSelected}
              disabled={action.busy || !selectable.length}
              onChange={(event) =>
                setSelected(
                  event.target.checked ? selectable.map(({ match }) => match.id) : [],
                )
              }
            />
            Select all eligible matches ({chosen.length} of {selectable.length})
          </label>
          {review.map(({ match, template, failed }) => (
            <label
              key={match.id}
              className="flex items-start gap-3 border-t border-divider pt-3 text-control"
            >
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0"
                disabled={!template || action.busy || !before(match.kickoffAt, 3)}
                checked={selected.includes(match.id)}
                onChange={(event) =>
                  setSelected(
                    event.target.checked
                      ? [...selected, match.id]
                      : selected.filter((id) => id !== match.id),
                  )
                }
              />
              <span className="grid min-w-0 gap-1 wrap-anywhere">
                <strong>{matchName(match)}</strong>
                <span>
                  {[kickoff(match.kickoffAt), match.stadiumName]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {template ? (
                  <>
                    <span>
                      {template.zonePrices
                        .map(
                          (z) =>
                            z.name +
                            " (" +
                            z.rows * z.seatsPerRow +
                            ") " +
                            money(z.price),
                        )
                        .join(" · ")}
                    </span>
                    <span>
                      Ticket limit:{" "}
                      {template.maxTicketsPerUser ?? match.maxTicketsPerUser}
                    </span>
                  </>
                ) : (
                  <span className="text-danger">
                    {failed
                      ? "Cannot verify pricing. Review the stadium zones or retry."
                      : "No saved template."}
                  </span>
                )}
              </span>
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button disabled={action.busy || !chosen.length} onClick={publish}>
              Publish selected ({chosen.length})
            </Button>
            <Button variant="outline" disabled={action.busy} onClick={reset}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
