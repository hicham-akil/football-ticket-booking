import { CheckCircle2, CircleAlert } from "lucide-react";
import { Field, Input } from "../../../shared/ui/controls.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { QrCamera } from "./QrCamera.jsx";
import { useCallback, useRef, useState } from "react";
import { useData } from "../../../shared/hooks/useData.js";
import { list } from "../../../shared/api/services.js";
import { kickoff } from "../../../shared/lib/formatters.js";
import { Select } from "../../../shared/ui/select.jsx";
import { Status } from "../../../shared/ui/Status.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { matchesPath } from "../../matches/api/matchService.js";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { checkInOutcome } from "../model/checkIn.js";
import { validateQR } from "../../tickets/api/ticketService.js";
import { Button } from "../../../shared/ui/button.jsx";

export function QRVerification() {
  const action = useAction(),
    flash = useFlash(),
    [token, setToken] = useState(""),
    [result, setResult] = useState(null);
  const [matchId, setMatchId] = useState("");
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [from] = useState(() =>
    new Date(Date.now() - 86400000).toISOString().slice(0, 19),
  );
  const params = new URLSearchParams({
    published: "true",
    page,
    size: 20,
    sort: "kickoffAt,asc",
  });
  // Include matches already in play and sold out. Search also covers older dates.
  if (search.trim()) params.set("search", search.trim());
  else params.set("from", from);
  const matches = useData(matchesPath(params));
  const options = list(matches.data).map((match) => ({
    value: String(match.id),
    label:
      "#" +
      match.id +
      " " +
      match.homeTeamName +
      " vs " +
      match.awayTeamName +
      " - " +
      kickoff(match.kickoffAt),
  }));
  const selected = options.find((option) => option.value === matchId);
  const scanner = useRef(null);
  const { setError } = action;
  const readCode = useCallback(
    (value) => {
      setResult(null);
      setError("");
      setToken(value);
      requestAnimationFrame(() => scanner.current?.focus());
    },
    [setError],
  );
  function chooseMatch(value) {
    setMatchId(value);
    setToken("");
    setResult(null);
    action.setError("");
  }
  const outcome = action.error ? checkInOutcome(null) : result?.outcome;
  const identity = [
    result?.ticketId != null && `Ticket #${result.ticketId}`,
    result?.matchId != null && `Match #${result.matchId}`,
  ].filter(Boolean);
  const seat = [
    result?.zoneName && `Zone ${result.zoneName}`,
    result?.seatRow != null && `Row ${result.seatRow}`,
    result?.seatNumber != null && `Seat ${result.seatNumber}`,
  ].filter(Boolean);

  return (
    <Card as="section" className="grid max-w-xl gap-4">
      <div>
        <h2>Ticket check-in</h2>
        <p id="check-in-warning" className="text-meta text-muted-foreground">
          A successful check-in marks the ticket as used immediately. It cannot be used
          for entry again. Submit only when the holder is ready to enter.
        </p>
      </div>
      <Field label="Search by team or stadium">
        <Input
          type="search"
          value={search}
          disabled={action.busy}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(0);
            chooseMatch("");
          }}
        />
      </Field>
      <Status state={matches} subject="matches" empty="No published matches found." />
      <Field label="Admission match">
        <Select
          value={selected ? matchId : ""}
          disabled={action.busy || !options.length}
          options={[{ value: "", label: "Choose a match" }, ...options]}
          onValueChange={chooseMatch}
        />
      </Field>
      <PaginationBar
        data={matches.data}
        page={page}
        disabled={action.busy}
        setPage={(next) => {
          setPage(next);
          chooseMatch("");
        }}
      />
      {selected && (
        <div className="grid gap-1 rounded-control bg-soft p-3 text-meta [overflow-wrap:anywhere]">
          <span className="text-legend text-ink-soft">Checking admission for</span>
          <strong>{selected.label}</strong>
        </div>
      )}
      {selected && !action.busy && !token && (
        <QrCamera
          key={matchId}
          onRead={readCode}
          onStart={() => {
            setResult(null);
            setError("");
          }}
        />
      )}
      <form
        className="grid gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!selected || !token.trim() || action.busy) return;
          setResult(null);
          action
            .run(async () => {
              const response = await validateQR(token.trim(), Number(matchId));
              const feedback = checkInOutcome(response, Number(matchId));
              setResult({ ...response, outcome: feedback });
              if (feedback.accepted) flash.success("Ticket checked in.");
              else flash.error(feedback.title || "Check-in rejected.");
              if (response?.valid === false || feedback.accepted) {
                setToken("");
              }
            })
            .finally(() => requestAnimationFrame(() => scanner.current?.focus()));
        }}
      >
        <Field label="Ticket QR code (scan or type)">
          <Input
            required
            aria-describedby="check-in-warning"
            ref={scanner}
            disabled={!selected || action.busy}
            value={token}
            onChange={(e) => {
              setResult(null);
              action.setError("");
              setToken(e.target.value);
            }}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            maxLength={36}
          />
        </Field>
        <Button
          className="w-fit"
          busy={action.busy}
          disabled={!selected || !token.trim()}
          loadingLabel="Checking in…"
        >
          Check in and mark as used
        </Button>
      </form>
      {outcome && (
        <div
          className={
            outcome.accepted
              ? "grid gap-1 rounded-panel border border-success/30 bg-success-soft p-4 text-success"
              : "grid gap-1 rounded-panel border border-danger/30 bg-danger-soft p-4 text-danger"
          }
          role={outcome.accepted ? "status" : "alert"}
        >
          <h2 className="m-0 flex items-center gap-2 text-subsection font-bold">
            {outcome.accepted ? (
              <CheckCircle2 size={18} aria-hidden="true" />
            ) : (
              <CircleAlert size={18} aria-hidden="true" />
            )}
            {outcome.title}
          </h2>
          {action.error && (
            <p className="text-meta">
              The check-in request failed. The ticket may already be marked as used.
            </p>
          )}
          <p className="text-meta">{outcome.message}</p>
          {identity.length > 0 && (
            <p className="text-legend font-medium">{identity.join(" · ")}</p>
          )}
          {seat.length > 0 && (
            <p className="text-legend font-medium">{seat.join(" · ")}</p>
          )}
        </div>
      )}
    </Card>
  );
}
