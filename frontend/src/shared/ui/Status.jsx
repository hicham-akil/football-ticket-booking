import { Button } from "./button.jsx";

export function Feedback({ children, tone = "info" }) {
  if (!children) return null;
  const color =
    tone === "error"
      ? "text-danger bg-danger-soft"
      : tone === "success"
        ? "text-success bg-success-soft"
        : "text-ink-soft bg-soft";
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`${color} my-grid rounded-control px-4 py-3 text-control [overflow-wrap:anywhere] [--primary:var(--color-action)] [--primary-foreground:var(--color-canvas)] [--fp-focus:var(--color-action)]`}
    >
      {children}
    </div>
  );
}

function emptyList(data) {
  const rows = Array.isArray(data) ? data : data?.content;
  return Array.isArray(rows) && rows.length === 0;
}

export function Status({ state, subject = "data", showStale = false, empty }) {
  const older = showStale && state.stale != null && !emptyList(state.stale);
  if (state.loading) {
    return (
      <Feedback>
        {state.refreshing ? "Refreshing" : "Loading"} {subject}…
        {older && " Showing older results until the refresh completes."}
      </Feedback>
    );
  }
  if (state.error) {
    return (
      <Feedback tone="error">
        <div className="flex flex-wrap items-center gap-grid">
          <span>
            Could not load {subject}. {state.error}
            {older && " Showing older results. Refresh to verify the latest status."}
          </span>
          {state.retryable !== false && state.refresh && (
            <Button type="button" secondary onClick={state.refresh}>
              Try again
            </Button>
          )}
        </div>
      </Feedback>
    );
  }
  return empty && emptyList(state.data) ? <Feedback>{empty}</Feedback> : null;
}
