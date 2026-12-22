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
import {
  listingPath,
  viewerListingPath,
  reserveListing,
  payForListing,
} from "../api/resaleService.js";
import { Listing } from "./Listing.jsx";
import { SignInLink } from "../../auth/components/SignInLink.jsx";
import { Button } from "../../../shared/ui/button.jsx";

export function ResalePurchase({ id }) {
  const { user } = useAuth();
  const listingState = useData(user ? viewerListingPath(id) : listingPath(id), {
      poll: 5000,
      publicOnly: !user,
    }),
    now = useNow(),
    action = useAction();
  const v = listingState.data?.id === Number(id) ? listingState.data : null;
  const { canReserve, canPay, purchased } = resaleState(v, id, user, now);
  // Scope feedback to the attempted reservation, never cache a listing snapshot.
  const [attempt, setAttempt] = useState(null);
  const sameAttempt = canReserve
    ? attempt === "reserve"
    : canPay && attempt === v.reservedUntil;
  const declined =
    sameAttempt &&
    canPay &&
    !action.busy &&
    !action.error &&
    v.paymentStatus === "DECLINED";

  function submit(accepted) {
    const paying = typeof accepted === "boolean";
    const current = resaleState(v, id, user);
    if (paying ? !current.canPay : !current.canReserve) return;
    action.run(async () => {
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
        listingState.refresh();
      }
    });
  }

  return (
    <>
      <Link to={MARKETPLACE_ROUTE}>← Back to resale</Link>
      <Status state={listingState} layout="detail" subject="listing details" />
      {listingState.error && attempt && action.error && (
        <p role="status">Outcome unknown. Refresh the listing before trying again.</p>
      )}
      {!listingState.loading && !listingState.error && !v && (
        <p role="alert">Listing unavailable. Check the resale marketplace.</p>
      )}
      {sameAttempt && <ActionError action={action} />}
      {purchased && (
        <Feedback tone="success">Purchase confirmed. Check your tickets.</Feedback>
      )}
      {declined && <p role="status">Payment declined. Check your reservation.</p>}
      {v && (
        <Listing v={v}>
          <>
            {canReserve && (
              <Button disabled={action.busy} onClick={() => submit()}>
                Reserve for 10 minutes
              </Button>
            )}
            {canPay && (
              <>
                <Countdown
                  expiry={v.reservedUntil}
                  onExpire={action.busy ? undefined : listingState.refresh}
                />
                <Button disabled={action.busy} onClick={() => submit(true)}>
                  Simulate approved payment
                </Button>
                <Button secondary disabled={action.busy} onClick={() => submit(false)}>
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
