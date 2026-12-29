import { CheckoutMatch } from "../components/CheckoutMatch.jsx";
import { useEffect, useState, useRef } from "react";
import { Link, generatePath, useNavigate, useLocation } from "react-router-dom";
import { CART_ROUTE, MATCH_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { LoginRegisterForm } from "../../auth/components/LoginRegisterForm.jsx";
import { matchPath, reserveMatchSeats } from "../../matches/api/matchService.js";
import { reservationMessages } from "../../matches/model/reservationMessages.js";
import { getPublic } from "../../../shared/api/services.js";
import { Modal } from "../../../shared/ui/modal.jsx";
import { RecoverHolds } from "./RecoverHolds.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { Button } from "../../../shared/ui/button.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { money } from "../../../shared/lib/formatters.js";
import { sumPrices } from "../../../shared/lib/rules.js";
import { CartItems } from "./CartItems.jsx";
import { useBooking } from "../hooks/BookingContext.jsx";
import { readDraft, saveDraft } from "../model/guestCart.js";

export function GuestCart({ checkout, action, sandbox }) {
  const { user } = useAuth();
  const { setBooking } = useBooking();
  const [draft, setDraft] = useState(readDraft);
  const [mode, setMode] = useState(null);
  const navigate = useNavigate();
  const { state } = useLocation();
  const request = useRef(null);
  const { matchId, seats, zoneId, pages } = draft;
  const review = generatePath(MATCH_DETAILS_ROUTE, { id: matchId });

  function proceed() {
    if (!user) {
      setMode("login");
      return;
    }
    action.run(async () => {
      const controller = new AbortController();
      request.current = controller;
      const { signal } = controller;
      const match = await getPublic(matchPath(matchId), { signal });
      if (signal.aborted) return;
      if (match.id !== matchId || seats.length > match.maxTicketsPerUser)
        throw new Error("Review the current match and ticket limit.");
      const result = await reserveMatchSeats({
        match,
        selected: seats,
        zoneId,
        inventory: { zoneId, page: pages[0], pages },
        signal,
      });
      if (signal.aborted) return;
      if (result.outcome !== "locked")
        throw result.error ?? new Error(reservationMessages[result.outcome]);
      if (!setBooking(result.booking)) return;
      saveDraft(null);
      await checkout(result.booking);
    });
  }
  const resume = useRef(null);
  useEffect(() => {
    resume.current = proceed;
  });
  useEffect(() => {
    if (!sandbox || !user || state?.checkoutUser !== user.id) return;
    const timer = setTimeout(() => {
      navigate(CART_ROUTE, { replace: true, state: null });
      resume.current();
    }, 0);
    return () => clearTimeout(timer);
  }, [user, state, navigate, sandbox]);
  useEffect(() => () => request.current?.abort(), []);
  return (
    <section>
      <h1>My cart</h1>
      <Card className="grid gap-4">
        <CheckoutMatch matchId={matchId} />
        <p>
          These seats are not held yet. We’ll check availability and prices before
          payment.
        </p>
        <CartItems
          seats={seats}
          active
          disabled={action.busy}
          onRemove={(seat) => {
            const remaining = seats.filter((s) => s.id !== seat.id);
            const next = remaining.length ? { ...draft, seats: remaining } : null;
            saveDraft(next);
            if (next) setDraft(next);
            else navigate(CART_ROUTE, { replace: true });
          }}
        />
        <strong>Total {money(sumPrices(seats))}</strong>
        <ActionError action={action} />
        <div className="flex flex-wrap items-center justify-end gap-4">
          <Link
            className="text-control font-semibold hover:underline"
            to={review}
            state={{ reviewCart: true }}
          >
            Review seats
          </Link>
          <Button
            disabled={!sandbox}
            busy={action.busy}
            loadingLabel="Checking seats…"
            onClick={proceed}
          >
            {user ? "Continue to payment" : "Pay"}
          </Button>
        </div>
      </Card>
      {user && action.error && !action.busy && <RecoverHolds />}
      <Modal
        open={!!mode}
        title={mode === "register" ? "Create an account" : "Sign in to pay"}
        onClose={() => setMode(null)}
      >
        <p className="mb-3 text-meta text-ink-soft">
          Your selection stays in your cart. We’ll recheck the seats and prices when you
          continue.
        </p>
        <LoginRegisterForm
          key={mode}
          register={mode === "register"}
          onSwitch={() => setMode(mode === "register" ? "login" : "register")}
          onAuthenticated={(account) =>
            navigate(CART_ROUTE, { replace: true, state: { checkoutUser: account.id } })
          }
        />
      </Modal>
    </section>
  );
}
