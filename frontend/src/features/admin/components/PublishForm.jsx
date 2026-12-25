import { Field, Input } from "../../../shared/ui/controls.jsx";
import { useEffect, useRef } from "react";
import { Card } from "../../../shared/ui/card.jsx";
import { allPages, get } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { matchName } from "../../../shared/lib/formatters.js";
import { assignedStadium, publicationPayload, zoneError } from "../model/publication.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { matchPath } from "../../matches/api/matchService.js";
import { stadiumsPath, stadiumZonesPath, publishMatch } from "../api/adminService.js";
import { Button } from "../../../shared/ui/button.jsx";

export function PublishForm({ match, onDone, inModal = false }) {
  const stadiums = useData(stadiumsPath, { all: true });
  const { stadium, error } = assignedStadium(match, stadiums.data);

  const body = (
    <>
      {!inModal && <h3 className="m-0 text-section">Publish {matchName(match)}</h3>}
      <Status state={stadiums} layout="compact" subject="stadiums" />
      {!stadiums.loading &&
        !stadiums.error &&
        (error ? (
          <p role="alert" className="text-meta text-danger">
            {error}
          </p>
        ) : (
          <StadiumPrices
            key={stadium.id}
            stadium={stadium}
            match={match}
            onDone={onDone}
          />
        ))}
    </>
  );

  if (inModal) return <div className="grid gap-3">{body}</div>;
  return (
    <Card as="section" className="grid gap-3">
      {body}
    </Card>
  );
}

function StadiumPrices({ stadium, match, onDone }) {
  const path = stadiumZonesPath(stadium.id);
  const zones = useData(path, { all: true });
  const action = useAction();
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);

  const error = zoneError(stadium.id, zones.data);
  const ready = !zones.loading && !zones.error && !error;

  function submit(event) {
    event.preventDefault();
    if (!ready || action.busy) return;
    const form = new FormData(event.currentTarget);
    action.run(async () => {
      const payload = publicationPayload(stadium.id, zones.data, form);
      const controller = new AbortController();
      request.current = controller;
      const { signal } = controller;

      // Another administrator may have changed the match or zones during pricing.
      const [current, venues, latest] = await Promise.all([
        get(matchPath(match.id), { signal }),
        allPages(stadiumsPath, { signal }),
        allPages(path, { signal }),
      ]);
      if (signal.aborted) return;
      if (
        current?.id !== match.id ||
        current.published !== false ||
        assignedStadium(current, venues).stadium?.id !== stadium.id
      ) {
        throw new Error(
          "The match or its assigned stadium has changed. Refresh the match before publishing.",
        );
      }
      publicationPayload(stadium.id, latest, form);
      const rendered = new Map(zones.data.map((zone) => [zone.id, zone]));
      if (
        latest.some((zone) => {
          const previous = rendered.get(zone.id);
          return previous.name !== zone.name || previous.totalSeats !== zone.totalSeats;
        })
      ) {
        throw new Error(
          "The stadium zones have changed. Refresh the match and review all prices.",
        );
      }
      await publishMatch(match.id, payload);
      if (!signal.aborted) onDone();
    });
  }

  return (
    <>
      <p className="text-meta text-ink-soft">
        Assigned stadium:{" "}
        {[stadium.name, stadium.city, stadium.country].filter(Boolean).join(" · ")}
      </p>
      <Status state={zones} layout="compact" subject="stadium zones" />
      {!zones.loading && !zones.error && error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      {ready && (
        <form className="grid max-w-md gap-3.5" noValidate onSubmit={submit}>
          {zones.data.map((zone) => (
            <Field
              key={JSON.stringify([zone.id, zone.name, zone.totalSeats])}
              label={`${zone.name} · ${zone.totalSeats} seats · Price (MAD)`}
            >
              <Input
                name={"zone-" + zone.id}
                type="number"
                min="0"
                max="99999999.99"
                step="0.01"
                disabled={action.busy}
                required
              />
            </Field>
          ))}
          <Field label="Ticket limit per user">
            <Input
              name="cap"
              type="number"
              min="1"
              max="10"
              placeholder="Leave blank to keep the current limit"
              disabled={action.busy}
            />
          </Field>
          <Button
            className="w-fit"
            busy={action.busy}
            loadingLabel="Checking and publishing…"
          >
            Publish and generate seats
          </Button>
        </form>
      )}
      <ActionError action={action} />
    </>
  );
}
