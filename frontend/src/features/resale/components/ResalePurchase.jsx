import { useState } from "react";
import { Link } from "react-router-dom";
import { MARKETPLACE_ROUTE, MY_TICKETS_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useData } from "../../../shared/hooks/useData.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { Countdown } from "../../../shared/ui/countdown.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { paymentReference } from "../../../shared/lib/rules.js";
import { resaleState } from "../model/resaleState.js";
import { listingPath, reserveListing, payForListing } from "../api/resaleService.js";
import { Listing } from "./Listing.jsx";
import { SignInLink } from "../../auth/components/SignInLink.jsx";
import { Button } from "../../../shared/ui/button.jsx";

export function ResalePurchase({ id }) {
  const s = useData(listingPath(id), { poll: 5000, publicOnly: true }),
    { user } = useAuth(),
    now = useNow(),
    a = useAction();
  const v = s.data?.id === Number(id) ? s.data : null;
  const { canReserve, canPay, purchased } = resaleState(v, id, user, now);
  // Scope feedback to the attempted reservation, never cache a listing snapshot.
  const [attempt, setAttempt] = useState(null);
  const sameAttempt = canReserve
    ? attempt === "reserve"
    : canPay && attempt === v.reservedUntil;
  const declined =
    sameAttempt && canPay && !a.busy && !a.error && v.paymentStatus === "DECLINED";

  function submit(accepted) {
    const paying = typeof accepted === "boolean";
    const current = resaleState(v, id, user);
    if (paying ? !current.canPay : !current.canReserve) return;
    a.run(async () => {
      setAttempt(paying ? v.reservedUntil : "reserve");
      try {
        if (paying) {
          await payForListing(id, {
            paymentReference: paymentReference(),
            accepted,
          });
        } else {
          await reserveListing(id);
        }
      } finally {
        // Invalidate any in-flight poll, including after a lost write response.
        s.refresh();
      }
    });
  }

  return (
    <>
      <Link to={MARKETPLACE_ROUTE}>← Back to resale</Link>
      <Status state={s} subject="listing details" />
      {s.error && attempt && a.error && (
        <p role="status">Outcome unknown. Refresh the listing before trying again.</p>
      )}
      {!s.loading && !s.error && !v && (
        <p role="alert">Listing unavailable. Check the resale marketplace.</p>
      )}
      {sameAttempt && <ActionError action={a} />}
      {purchased && (
        <Feedback tone="success">Purchase confirmed. Check your tickets.</Feedback>
      )}
      {declined && <p role="status">Payment declined. Check your reservation.</p>}
      {v && (
        <Listing v={v}>
          <>
            {canReserve && (
              <Button disabled={a.busy} onClick={() => submit()}>
                Reserve for 10 minutes
              </Button>
            )}
            {canPay && (
              <>
                <Countdown
                  expiry={v.reservedUntil}
                  onExpire={a.busy ? undefined : s.refresh}
                />
                <Button disabled={a.busy} onClick={() => submit(true)}>
                  Simulate approved payment
                </Button>
                <Button secondary disabled={a.busy} onClick={() => submit(false)}>
                  Simulate declined payment
                </Button>
              </>
            )}
            {!user && <SignInLink>Sign in</SignInLink>}
            <Link to={MY_TICKETS_ROUTE}>My tickets</Link>
          </>
        </Listing>
      )}
    </>
  );
}
