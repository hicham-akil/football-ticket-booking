import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState, useEffect } from "react";
import {
  AlertTriangle,
  CircleAlert,
  CheckCircle2,
  Info,
  Inbox,
  RotateCw,
} from "lucide-react";
import { FLASH_DURATION, flashMotionProps } from "../hooks/FlashContext.jsx";
import { Button } from "./button.jsx";
import { Skeleton } from "./skeleton.jsx";
const tones = {
  info: [Info, "bg-blue-50 text-blue-800"],
  success: [CheckCircle2, "bg-success-soft text-success"],
  warning: [AlertTriangle, "bg-warning-soft text-warning"],
  error: [CircleAlert, "bg-danger-soft text-danger"],
};
export function Feedback({ children, tone = "info", timed = true }) {
  return (
    <AnimatePresence initial={false}>
      {children && (
        <TimedMessage key={String(children)} timed={timed} duration={FLASH_DURATION}>
          <FeedbackMessage tone={tone}>{children}</FeedbackMessage>
        </TimedMessage>
      )}
    </AnimatePresence>
  );
}

export function TimedMessage({ children, timed = true, duration = FLASH_DURATION }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!timed) return;
    const timeout = setTimeout(() => setVisible(false), duration);
    return () => clearTimeout(timeout);
  }, [timed, duration]);
  const reduced = useReducedMotion();
  if (!timed) return children;
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          {...flashMotionProps(reduced)}
          className="will-change-[transform,opacity]"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
function FeedbackMessage({ children, tone }) {
  const [Icon, color] = tones[tone] ?? tones.info;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={
        color +
        " my-grid flex items-start gap-2 rounded-control px-4 py-3 text-control wrap-anywhere"
      }
    >
      <Icon size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
export function EmptyState({ children }) {
  return (
    <div
      role="status"
      className="my-grid grid justify-items-center gap-3 rounded-panel border border-divider bg-canvas p-8 text-center text-control text-ink-soft"
    >
      <Inbox aria-hidden="true" />
      {children}
    </div>
  );
}
export function ErrorState({ children, onRetry }) {
  return (
    <Feedback tone="error" timed={!onRetry}>
      <div className="flex flex-wrap items-center gap-grid">
        <span>{children}</span>
        {onRetry && (
          <Button type="button" variant="outline" onClick={onRetry}>
            <RotateCw />
            Try again
          </Button>
        )}
      </div>
    </Feedback>
  );
}
function emptyList(data) {
  const rows = Array.isArray(data) ? data : data?.content;
  return Array.isArray(rows) && !rows.length;
}
export function LoadingState({ subject, layout = "rows" }) {
  const grid = layout === "grid",
    detail = layout === "detail",
    seats = layout === "seats",
    compact = layout === "compact";
  return (
    <div
      role="status"
      aria-busy="true"
      className={
        "grid gap-3 my-3 " +
        (grid
          ? "sm:grid-cols-2 lg:grid-cols-3"
          : seats
            ? "grid-cols-6 sm:grid-cols-12"
            : "")
      }
    >
      <span className="sr-only">Loading {subject}…</span>
      {Array.from(
        { length: seats ? 48 : detail || compact ? 1 : grid ? 3 : 5 },
        (_, index) =>
          seats || compact ? (
            <Skeleton key={index} className="h-(--fp-control-height)" />
          ) : (
            <div
              key={index}
              className={
                "flex gap-4 items-center rounded-panel border border-divider bg-canvas p-4 " +
                (detail || grid ? "flex-col justify-center" : "max-tablet:flex-col")
              }
            >
              <Skeleton className={detail ? "size-16" : "size-10 shrink-0"} />
              <div className="grid w-full gap-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
              {(detail || grid) && (
                <Skeleton className={detail ? "h-56 w-full" : "h-32 w-32"} />
              )}
              <Skeleton className="h-(--fp-control-height) w-32 shrink-0" />
            </div>
          ),
      )}
    </div>
  );
}
export function Status({ state, subject = "data", showStale = false, empty, layout }) {
  const older = showStale && state.stale != null && !emptyList(state.stale);
  if (state.loading) {
    if (state.refreshing || older)
      return (
        <Feedback>
          {state.refreshing ? "Refreshing" : "Loading"} {subject}…
          {older && " Showing older results until the refresh completes."}
        </Feedback>
      );
    return <LoadingState subject={subject} layout={layout} />;
  }
  if (state.error)
    return (
      <ErrorState onRetry={state.retryable !== false ? state.refresh : undefined}>
        Could not load {subject}. {state.error}
        {older && " Showing older results. Refresh to verify the latest status."}
      </ErrorState>
    );
  return empty && emptyList(state.data) ? <EmptyState>{empty}</EmptyState> : null;
}
