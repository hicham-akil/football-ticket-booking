import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { STAFF_ROLES, useAuth } from "../../features/auth/hooks/AuthContext.jsx";
import { Button, buttonVariants } from "../../shared/ui/button.jsx";
import { lastPage } from "../routes/lastPage.js";
import { returnPath } from "../routes/returnPath.js";
import {
  HOME_ROUTE,
  MATCHES_ROUTE,
  MATCH_DETAILS_ROUTE,
  MARKETPLACE_ROUTE,
  RESALE_DETAILS_ROUTE,
  PROFILE_ROUTE,
  ADMIN_ROUTE,
  KPI_ROUTE,
  CART_ROUTE,
  MY_TICKETS_ROUTE,
  TICKET_DETAILS_ROUTE,
  MY_ORDERS_ROUTE,
  MY_LISTINGS_ROUTE,
} from "../routes/Routes.jsx";

function destination(user) {
  const allowed = [
    HOME_ROUTE,
    MATCHES_ROUTE,
    MATCH_DETAILS_ROUTE,
    MARKETPLACE_ROUTE,
    RESALE_DETAILS_ROUTE,
  ];
  if (user) allowed.push(PROFILE_ROUTE);
  if (STAFF_ROLES.includes(user?.role)) allowed.push(ADMIN_ROUTE, KPI_ROUTE);
  if (!user || user.role === "SUPPORTER") allowed.push(CART_ROUTE);
  if (user?.role === "SUPPORTER")
    allowed.push(
      MY_TICKETS_ROUTE,
      TICKET_DETAILS_ROUTE,
      MY_ORDERS_ROUTE,
      MY_LISTINGS_ROUTE,
    );
  return returnPath(lastPage(user?.id), allowed, HOME_ROUTE);
}

export function ErrorPage({ code }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const reduced = useReducedMotion();
  const denied = code === 403;
  const back = destination(user);
  const [seconds, setSeconds] = useState(3);

  useEffect(() => {
    if (!denied) return;
    const tick = setInterval(() => setSeconds((n) => Math.max(1, n - 1)), 1000);
    const redirect = setTimeout(() => navigate(back, { replace: true }), 3000);
    return () => {
      clearInterval(tick);
      clearTimeout(redirect);
    };
  }, [denied, location.key, navigate, back]);

  return (
    <main className="fp-canvas grid min-h-dvh place-items-center px-5 py-12">
      <motion.section
        aria-labelledby="error-title"
        className="w-full max-w-xl text-center"
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: "easeOut" }}
      >
        <div className="relative isolate mb-8 grid place-items-center overflow-hidden rounded-hero bg-discovery py-9">
          <svg
            aria-hidden="true"
            className="absolute inset-0 -z-10 size-full text-white/60"
            viewBox="0 0 540 230"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="14" y="14" width="512" height="202" rx="4" />
            <path d="M270 14v202M14 54h74v122H14M526 54h-74v122h74M14 88h28v54H14M526 88h-28v54h28" />
            <circle cx="270" cy="115" r="55" />
          </svg>
          <span className="text-[clamp(6rem,22vw,10rem)] font-extrabold leading-none tracking-[-0.065em] tabular-nums">
            {code}
          </span>
        </div>
        <h1 id="error-title" className="mb-3 text-hero">
          {denied ? "Access denied" : "Page not found"}
        </h1>
        <p className="text-ink-soft">
          {denied
            ? "You don’t have permission to access this page."
            : "The page you’re looking for doesn’t exist or has moved."}
        </p>
        {denied && (
          <p className="mt-2 text-meta text-muted-foreground" role="timer">
            Returning {back === HOME_ROUTE ? "home" : "to your previous page"} in{" "}
            {seconds} {seconds === 1 ? "second" : "seconds"}…
          </p>
        )}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button
            variant={denied ? "primary" : "outline"}
            onClick={() => navigate(back, { replace: true })}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {denied ? "Go back now" : "Go back"}
          </Button>
          {!denied && (
            <Link className={buttonVariants()} to={MATCHES_ROUTE} replace>
              Browse matches
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </motion.section>
    </main>
  );
}
