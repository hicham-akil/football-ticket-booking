import { Input } from "../../../shared/ui/controls.jsx";
import { cardStyle } from "../../../shared/ui/card.jsx";
import { useState } from "react";
import { useAction } from "../../../shared/hooks/useAction.js";
import { checkInOutcome } from "../model/checkIn.js";
import { validateQR } from "../../tickets/api/ticketService.js";
import { Button } from "../../../shared/ui/button.jsx";

export function QRVerification() {
  const action = useAction(),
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
    <section className={cardStyle}>
      <h2>Ticket check-in</h2>
      <p id="check-in-warning">
        A successful check-in marks the ticket as used immediately. It cannot be used for
        entry again. Submit only when the holder is ready to enter.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!token.trim() || action.busy) return;
          setResult(null);
          action.run(async () => {
            const response = await validateQR(token.trim());
            const feedback = checkInOutcome(response);
            setResult({ ...response, outcome: feedback });
            if (response?.valid === false || feedback.accepted) {
              setToken("");
            }
          });
        }}
      >
        <label>
          Ticket QR code (scan or type)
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
        </label>
        <Button busy={action.busy} disabled={!token.trim()} loadingLabel="Checking in…">
          Check in and mark as used
        </Button>
      </form>
      {outcome && (
        <div
          className={
            outcome.accepted
              ? "rounded-xl p-[18px] border border-solid border-available bg-legacy-approved"
              : "rounded-xl p-[18px] border border-solid border-sold bg-legacy-declined"
          }
          role={outcome.accepted ? "status" : "alert"}
        >
          <h2>{outcome.title}</h2>
          {action.error && (
            <p>The check-in request failed. The ticket may already be marked as used.</p>
          )}
          <p>{outcome.message}</p>
          {identity.length > 0 && <p>{identity.join(" · ")}</p>}
          {seat.length > 0 && <p>{seat.join(" · ")}</p>}
        </div>
      )}
    </section>
  );
}
