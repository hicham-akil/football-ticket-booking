import { CheckCircle2, CircleAlert } from "lucide-react";
import { Field, Input } from "../../../shared/ui/controls.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { useState } from "react";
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
      <form
        className="grid gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!token.trim() || action.busy) return;
          setResult(null);
          action.run(async () => {
            const response = await validateQR(token.trim());
            const feedback = checkInOutcome(response);
            setResult({ ...response, outcome: feedback });
            if (feedback.accepted) flash.success("Ticket checked in.");
            else flash.error(feedback.title || "Check-in rejected.");
            if (response?.valid === false || feedback.accepted) {
              setToken("");
            }
          });
        }}
      >
        <Field label="Ticket QR code (scan or type)">
          <Input
            required
            aria-describedby="check-in-warning"
            disabled={action.busy}
            value={token}
            onChange={(e) => {
              setResult(null);
              action.setError("");
              setToken(e.target.value);
            }}
            autoComplete="off"
          />
        </Field>
        <Button
          className="w-fit"
          busy={action.busy}
          disabled={!token.trim()}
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
