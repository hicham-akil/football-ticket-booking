import { before } from "../../../shared/lib/rules.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { Field, Input } from "../../../shared/ui/controls.jsx";
import { useEffect, useRef, useState } from "react";
import { Modal, useConfirmation } from "../../../shared/ui/modal.jsx";
import { allPages, get } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { matchName, money } from "../../../shared/lib/formatters.js";
import { assignedStadium, publicationPayload, zoneError } from "../model/publication.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { matchPath } from "../../matches/api/matchService.js";
import {
  stadiumsPath,
  stadiumZonesPath,
  publishMatch,
  matchPricingPath,
  saveMatchPrices,
  loadTemplate,
  saveTemplate,
} from "../api/adminService.js";
import { Button } from "../../../shared/ui/button.jsx";

export function PublishForm({ match, onDone, onClose, onRefresh, refreshing }) {
  const action = useAction();
  function close() {
    action.setError("");
    onClose();
  }
  return (
    <Modal
      open={!!match || refreshing}
      className="max-w-2xl p-4 sm:p-6"
      title={
        match
          ? (match.published ? "Edit prices for " : "Set prices for ") + matchName(match)
          : "Refreshing prices…"
      }
      onClose={action.busy ? undefined : close}
    >
      {match && (
        <PricingContent
          key={match.id}
          match={match}
          action={action}
          onDone={onDone}
          onClose={close}
          onRefresh={() => {
            action.setError("");
            onRefresh();
          }}
        />
      )}
    </Modal>
  );
}

function PricingContent({ match, action, onDone, onClose, onRefresh }) {
  const stadiums = useData(stadiumsPath, { all: true });
  const { stadium, error } = assignedStadium(match, stadiums.data);
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {stadium && !error && (
          <p className="mr-auto text-meta text-ink-soft">
            Assigned stadium:{" "}
            {[stadium.name, stadium.city, stadium.country].filter(Boolean).join(" · ")}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={action.busy}
          onClick={onRefresh}
        >
          Refresh
        </Button>
      </div>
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
            action={action}
            stadium={stadium}
            match={match}
            onDone={onDone}
            onClose={onClose}
          />
        ))}
    </>
  );
}

function StadiumPrices({ stadium, match, onDone, onClose, action }) {
  const path = stadiumZonesPath(stadium.id);
  const zones = useData(path, { all: true });
  const [ask, confirmation] = useConfirmation();
  const request = useRef(null);
  const formRef = useRef(null);
  const flash = useFlash();
  const [ticketLimit, setTicketLimit] = useState("");
  const [changes, setChanges] = useState({});
  const [editedRevision, setEditedRevision] = useState(null);
  const error = zoneError(stadium.id, zones.data);
  const quote = useData(
    !zones.loading && !zones.error && !error ? matchPricingPath(match.id) : null,
  );
  const lines = new Map(quote.data?.zonePrices?.map((line) => [line.zoneId, line]));
  const currentZones = match.published
    ? zones.data?.filter((zone) => lines.has(zone.id))
    : zones.data;
  const ready =
    !zones.loading &&
    !zones.error &&
    !error &&
    !!quote.data?.revision &&
    quote.data.published === match.published &&
    lines.size > 0 &&
    lines.size === currentZones?.length &&
    currentZones.every((zone) => {
      const line = lines.get(zone.id);
      return (
        line?.name === zone.name &&
        Number.isFinite(line.price) &&
        Number.isFinite(line.automaticPrice) &&
        typeof line.manual === "boolean"
      );
    });
  const stale = editedRevision && editedRevision !== quote.data?.revision;
  const isManual = (line) => changes[line.zoneId] ?? line.manual;
  function changeSource(zoneId, manual) {
    setEditedRevision(quote.data.revision);
    setChanges((previous) => ({ ...previous, [zoneId]: manual }));
  }

  function applyTemplate() {
    action.run(async () => {
      const template = await loadTemplate(stadium.id);
      if (!template)
        throw new Error("No template yet. Enter prices and save a stadium template.");
      const fields = formRef.current?.elements;
      if (!fields) return;
      const prices = new Map(template.zonePrices.map((z) => [z.zoneId, z]));
      if (
        prices.size !== zones.data.length ||
        zones.data.some((z) => {
          const line = prices.get(z.id);
          return (
            !line ||
            line.name !== z.name ||
            line.rows * line.seatsPerRow !== z.totalSeats ||
            !fields.namedItem("zone-" + z.id)
          );
        })
      )
        throw new Error("Zones changed. Refresh and review the stadium template.");
      for (const line of prices.values())
        fields.namedItem("zone-" + line.zoneId).value = line.price;
      setEditedRevision(quote.data.revision);
      setChanges(Object.fromEntries([...prices.keys()].map((id) => [id, true])));
      setTicketLimit(template.maxTicketsPerUser ?? "");
      flash.success("Template applied. Review the prices before publishing.");
    });
  }
  useEffect(() => () => request.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    if (!ready || action.busy || stale) return;
    const mode = event.nativeEvent.submitter?.value;
    const saving = mode === "template";
    const updating = mode === "save" || match.published;
    const form = new FormData(event.currentTarget);
    // Match price edits never change the publication limit.
    if (updating) form.set("cap", "");
    if (
      saving &&
      !(await ask(
        "Save stadium template?",
        "Save these prices as the shared template for " +
          stadium.name +
          "? This replaces any previous template without changing published matches.",
        "Save template",
      ))
    )
      return;
    action.run(async () => {
      const payload = publicationPayload(stadium.id, currentZones, form);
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
        current.published !== match.published ||
        assignedStadium(current, venues).stadium?.id !== stadium.id
      ) {
        throw new Error(
          "The match or its assigned stadium has changed. Refresh the match before publishing.",
        );
      }
      const relevant = match.published
        ? latest.filter((zone) => lines.has(zone.id))
        : latest;
      publicationPayload(stadium.id, relevant, form);
      const rendered = new Map(zones.data.map((zone) => [zone.id, zone]));
      if (
        relevant.some((zone) => {
          const previous = rendered.get(zone.id);
          return previous.name !== zone.name || previous.totalSeats !== zone.totalSeats;
        })
      ) {
        throw new Error(
          "The stadium zones have changed. Refresh the match and review all prices.",
        );
      }
      if (saving) {
        const saved = await saveTemplate(stadium.id, payload);
        if (!saved?.revision) throw new Error("Template save could not be confirmed.");
        flash.success("Stadium template saved. No matches were published.");
        return;
      }
      payload.pricingRevision = quote.data.revision;
      payload.automaticZoneIds = [...lines.values()]
        .filter((line) => !isManual(line))
        .map((line) => line.zoneId);
      if (updating) {
        const saved = await saveMatchPrices(match.id, payload);
        if (!saved?.revision)
          throw new Error("Price changes could not be confirmed. Refresh the match.");
        setChanges({});
        setEditedRevision(null);
        flash.success(
          match.published
            ? "Prices saved. Existing reservations and orders are unchanged."
            : "Match prices saved. The match is still unpublished.",
        );
        quote.refresh();
        return;
      }
      if (!before(current.kickoffAt, 3))
        throw new Error("Publication closes three hours before kickoff.");
      await publishMatch(match.id, payload);
      if (!signal.aborted) onDone();
    });
  }

  return (
    <>
      {confirmation}
      <Status state={zones} layout="compact" subject="stadium zones" />
      {!zones.loading && !zones.error && error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      {!error && <Status state={quote} layout="compact" subject="match prices" />}
      {quote.data && !ready && !quote.loading && !quote.error && (
        <p role="alert" className="text-meta text-danger">
          Pricing does not match this stadium. Refresh the match to review the zones.
        </p>
      )}
      {stale && (
        <p role="alert" className="text-meta text-danger">
          Prices changed while you were editing. Refresh to review the latest prices
          before saving.
        </p>
      )}
      {ready && !stale && (
        <form
          key={quote.data.revision}
          ref={formRef}
          className="grid min-w-0 gap-3.5"
          noValidate
          onSubmit={submit}
        >
          <div className="flex flex-wrap items-center justify-end gap-3">
            <p className="mr-auto min-w-0 flex-[1_1_18rem] text-meta text-ink-soft">
              {match.published
                ? "Updates affect new reservations only. Held and sold tickets keep their prices."
                : "Automatic prices follow pricing rules. Editing an amount or applying a template sets a manual price."}
            </p>
            {!match.published && (
              <Button
                type="button"
                variant="outline"
                disabled={action.busy}
                onClick={applyTemplate}
              >
                Apply saved prices
              </Button>
            )}
          </div>
          <div className="grid min-w-0 items-start gap-4 sm:grid-cols-2">
            {currentZones.map((zone) => {
              const line = lines.get(zone.id);
              const manual = isManual(line);
              return (
                <div key={zone.id} className="grid gap-1.5">
                  <Field label={`${zone.name} · ${zone.totalSeats} seats · Price (DH)`}>
                    <Input
                      name={"zone-" + zone.id}
                      defaultValue={line.price}
                      onChange={() => changeSource(zone.id, true)}
                      type="number"
                      min="0"
                      max="99999999.99"
                      step="0.01"
                      disabled={action.busy}
                      required
                    />
                  </Field>
                  <div className="flex flex-wrap items-center justify-end gap-2 text-meta">
                    <span className="mr-auto">
                      {line.category === "VIP"
                        ? "VIP"
                        : line.category === "PREMIUM"
                          ? "Premium"
                          : "Standard"}{" "}
                      · {manual ? "Manual" : "Automatic"}
                    </span>
                    {manual && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={action.busy}
                        onClick={() => {
                          formRef.current.elements.namedItem("zone-" + zone.id).value =
                            line.automaticPrice;
                          changeSource(zone.id, false);
                        }}
                      >
                        Restore automatic ({money(line.automaticPrice)})
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {!match.published && (
            <Field label="Ticket limit per user">
              <Input
                name="cap"
                value={ticketLimit}
                onChange={(event) => setTicketLimit(event.target.value)}
                type="number"
                min="1"
                max="10"
                placeholder="Leave blank to keep the current limit"
                disabled={action.busy}
              />
            </Field>
          )}
          {!match.published && !before(match.kickoffAt, 3) && (
            <p
              role="status"
              className="rounded-control bg-soft px-3 py-2 text-meta text-danger"
            >
              Publication closes three hours before kickoff.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 border-t border-divider pt-4">
            {match.published && (
              <Button
                type="button"
                variant="outline"
                disabled={action.busy}
                onClick={onClose}
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              value="save"
              variant={match.published ? "primary" : "outline"}
              disabled={action.busy}
            >
              Save match prices
            </Button>
            {!match.published && (
              <>
                <Button
                  type="submit"
                  value="template"
                  variant="outline"
                  disabled={action.busy}
                >
                  Save stadium template
                </Button>
                <Button
                  disabled={!before(match.kickoffAt, 3)}
                  busy={action.busy}
                  loadingLabel="Checking prices…"
                >
                  Publish and generate seats
                </Button>
              </>
            )}
          </div>
        </form>
      )}
      <ActionError action={action} />
    </>
  );
}
