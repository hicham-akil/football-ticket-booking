import { useSandboxPayments } from "../../../shared/hooks/paymentCapabilities.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  Clock3,
  MapPin,
  Rows3,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { MARKETPLACE_ROUTE, MY_TICKETS_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useData } from "../../../shared/hooks/useData.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { Countdown } from "../../../shared/ui/countdown.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { StatusBadge } from "../../../shared/ui/badge.jsx";
import { SummaryCard } from "../../../shared/ui/SummaryCard.jsx";
import { TeamCrest } from "../../../shared/ui/TeamCrest.jsx";
import { kickoff, money } from "../../../shared/lib/formatters.js";
import { paymentReference, remaining } from "../../../shared/lib/rules.js";
import { resaleState } from "../model/resaleState.js";
import {
  listingPath,
  viewerListingPath,
  reserveListing,
  payForListing,
} from "../api/resaleService.js";
import { SignInLink } from "../../auth/components/SignInLink.jsx";
import { Button, buttonVariants } from "../../../shared/ui/button.jsx";

export function ResalePurchase({ id }) {
  const { user } = useAuth();
  const flash = useFlash();
  const reservationNotice = useRef(null);
  const listingState = useData(user ? viewerListingPath(id) : listingPath(id), {
      poll: 10000,
      publicOnly: !user,
    }),
    now = useNow(),
    action = useAction();
  const v = listingState.data?.id === Number(id) ? listingState.data : null;
  const sandbox = useSandboxPayments();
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
          if (reservationNotice.current != null) {
            flash.dismiss(reservationNotice.current);
            reservationNotice.current = null;
          }
          await payForListing(id, {
            paymentReference: paymentReference(),
            accepted,
          });
        } else {
          const result = await reserveListing(id);
          if (result?.id === Number(id) && result.status === "RESERVED")
            reservationNotice.current = flash.success("Resale ticket reserved.");
        }
      } finally {
        // Invalidate any in-flight poll, including after a lost write response.
        listingState.refresh();
      }
    });
  }

  return (
    <section>
      <Link
        className={buttonVariants({ variant: "outline", size: "sm" }) + " mb-5"}
        to={MARKETPLACE_ROUTE}
      >
        <ChevronLeft aria-hidden="true" />
        Back to resale
      </Link>
      <Status state={listingState} layout="detail" subject="listing details" />
      {listingState.error && attempt && action.error && (
        <Feedback tone="warning" timed={false}>
          Outcome unknown. Refresh the listing before trying again.
        </Feedback>
      )}
      {!listingState.loading && !listingState.error && !v && (
        <p role="alert" className="text-meta text-danger">
          Listing unavailable. Check the resale marketplace.
        </p>
      )}
      {sameAttempt && <ActionError action={action} />}
      {v?.paymentStatus === "REFUNDED" && (
        <Feedback timed={false}>
          Match cancelled. Your resale purchase was refunded.
        </Feedback>
      )}
      {purchased && (
        <Feedback tone="success">Purchase confirmed. Check your tickets.</Feedback>
      )}
      {declined && (
        <Feedback tone="error">Payment declined. Check your reservation.</Feedback>
      )}
      {v && (
        <article className="grid items-start gap-5 min-[1051px]:grid-cols-[minmax(0,1fr)_var(--container-detail)]">
          <Card className="grid min-w-0 gap-6 p-7 max-tablet:gap-4 max-tablet:p-4 [overflow-wrap:anywhere]">
            <div className="flex justify-center">
              <StatusBadge status={v.status} />
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-center">
              <div className="grid justify-items-center gap-2">
                <TeamCrest large src={v.homeTeamCrestUrl} name={v.homeTeamName} />
                <strong className="text-section font-bold [overflow-wrap:anywhere]">
                  {v.homeTeamName}
                </strong>
              </div>
              <span className="text-meta font-medium text-ink-soft">vs</span>
              <div className="grid justify-items-center gap-2">
                <TeamCrest large src={v.awayTeamCrestUrl} name={v.awayTeamName} />
                <strong className="text-section font-bold [overflow-wrap:anywhere]">
                  {v.awayTeamName}
                </strong>
              </div>
            </div>
            <dl className="grid grid-cols-2 divide-y divide-divider overflow-hidden rounded-panel border border-divider sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="grid gap-1 p-3">
                <dt className="flex items-center gap-1.5 text-legend text-muted-foreground">
                  <CalendarDays size={13} aria-hidden="true" />
                  Kickoff
                </dt>
                <dd className="text-meta font-semibold">{kickoff(v.kickoffAt)}</dd>
              </div>
              <div className="grid gap-1 p-3">
                <dt className="flex items-center gap-1.5 text-legend text-muted-foreground">
                  <MapPin size={13} aria-hidden="true" />
                  Stand
                </dt>
                <dd className="text-meta font-semibold">{v.zoneName}</dd>
              </div>
              <div className="grid gap-1 p-3">
                <dt className="flex items-center gap-1.5 text-legend text-muted-foreground">
                  <Rows3 size={13} aria-hidden="true" />
                  Row
                </dt>
                <dd className="text-meta font-semibold">{v.seatRow}</dd>
              </div>
              <div className="grid gap-1 p-3">
                <dt className="flex items-center gap-1.5 text-legend text-muted-foreground">
                  <UserRound size={13} aria-hidden="true" />
                  Seat
                </dt>
                <dd className="text-meta font-semibold">{v.seatNumber}</dd>
              </div>
            </dl>
            <ul className="grid gap-1.5 text-meta text-muted-foreground">
              <li className="flex items-center gap-2">
                <Check size={14} aria-hidden="true" className="shrink-0 text-ink-soft" />
                {v.originalPrice != null
                  ? "Original ticket price " + money(v.originalPrice)
                  : "Official ticket resale"}
              </li>
              <li className="flex items-center gap-2">
                <Clock3 size={14} aria-hidden="true" className="shrink-0 text-ink-soft" />
                Reservations last up to 10 minutes and end by kickoff.
              </li>
              <li className="flex items-center gap-2">
                <Check size={14} aria-hidden="true" className="shrink-0 text-ink-soft" />
                {sandbox
                  ? "Simulated payment, no real card details"
                  : "Checkout unavailable"}
              </li>
            </ul>
          </Card>

          <SummaryCard>
            <div className="grid gap-1">
              <span className="text-legend font-medium text-on-dark">Ticket price</span>
              <strong className="text-page font-extrabold tracking-price tabular-nums">
                {money(v.price)}
              </strong>
            </div>
            {sandbox && canReserve && (
              <Button
                variant="inverse"
                className="w-full"
                disabled={action.busy}
                onClick={() => submit()}
              >
                {remaining(v.kickoffAt, now) < 600
                  ? "Reserve until kickoff"
                  : "Reserve for 10 minutes"}
              </Button>
            )}
            {v.isBuyer && v.status === "RESERVED" && !canPay && (
              <div className="grid gap-2">
                <p role="status">
                  {remaining(v.reservedUntil, now) === 0
                    ? "Your resale reservation has expired."
                    : "Check the reservation before paying."}
                </p>
                <Button
                  variant="inverseOutline"
                  disabled={action.busy}
                  onClick={listingState.refresh}
                >
                  Check availability
                </Button>
              </div>
            )}
            {sandbox && canPay && (
              <div className="grid gap-2">
                <Countdown
                  expiry={v.reservedUntil}
                  onExpire={action.busy ? undefined : listingState.refresh}
                />
                <Button
                  variant="inverse"
                  className="w-full"
                  disabled={action.busy}
                  onClick={() => submit(true)}
                >
                  Simulate approved payment
                </Button>
                <Button
                  variant="inverseOutline"
                  className="w-full"
                  disabled={action.busy}
                  onClick={() => submit(false)}
                >
                  Simulate declined payment
                </Button>
              </div>
            )}
            {!user && (
              <SignInLink className={buttonVariants({ variant: "inverse" }) + " w-full"}>
                Sign in
              </SignInLink>
            )}
            {(!user || user.role === "SUPPORTER") && (
              <Link
                className="text-center text-meta font-semibold text-canvas hover:text-highlight"
                to={MY_TICKETS_ROUTE}
              >
                My tickets
              </Link>
            )}
          </SummaryCard>
        </article>
      )}
    </section>
  );
}
