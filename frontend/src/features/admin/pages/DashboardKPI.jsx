import { Input } from "../../../shared/ui/controls.jsx";
import { Button } from "../../../shared/ui/button.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { useState, useEffect } from "react";
import { models } from "powerbi-client";
import { PowerBIEmbed } from "powerbi-client-react";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useData } from "../../../shared/hooks/useData.js";
import { money } from "../../../shared/lib/formatters.js";
import { reportEndpoint, getReport, summaryPath } from "../api/adminService.js";
import { Status } from "../../../shared/ui/Status.jsx";

const pages = [
  "Overview",
  "Sales over time",
  "Matches and occupancy",
  "Zones and pricing",
  "Cancellations and payments",
  "Official resale",
  "Match details (drill-through)",
];
const percent = (value) => value + "%";
const metrics = [
  ["Revenue", "revenue", money],
  ["Tickets sold", "ticketsSold", String],
  ["Occupancy rate", "fillRate", percent],
  ["Cancellation rate", "cancellationRate", percent],
  ["Capacity", "capacity", String],
  ["Cancelled orders", "cancellations", String],
  ["Resale volume", "resaleVolume", money],
  ["Tickets resold", "ticketsResold", String],
  ["Resale rate", "resaleRate", percent],
];

function Summary() {
  const [range, setRange] = useState("");
  const state = useData(summaryPath + range);
  const data = state.data ?? state.stale;
  return (
    <>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const query = new URLSearchParams();
          for (const key of ["from", "to"])
            if (form.get(key)) query.set(key, form.get(key));
          setRange(query.size ? "?" + query : "");
        }}
        onReset={() => setRange("")}
      >
        <label className="my-0">
          Kickoff from
          <Input type="date" name="from" />
        </label>
        <label className="my-0">
          Kickoff to
          <Input type="date" name="to" />
        </label>
        <Button type="submit">Apply dates</Button>
        <Button type="reset" variant="outline">
          Reset dates
        </Button>
      </form>
      <Status state={state} subject="sales summary" showStale />
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3">
          {metrics.map(([label, key, format]) => (
            <Card className="p-4 text-meta font-semibold text-brand" key={key}>
              {label}
              <strong className="block text-ink wrap-anywhere">
                {Number.isFinite(data[key]) ? format(data[key]) : "Unavailable"}
              </strong>
            </Card>
          ))}
        </div>
      )}
      {!!data?.topMatches?.length && (
        <Card>
          <h3>Top matches by tickets sold</h3>
          {data.topMatches.map((match) => (
            <div
              key={match.matchId}
              className="flex flex-wrap justify-between gap-2 py-2"
            >
              <span>
                {match.homeTeamName} vs {match.awayTeamName}
              </span>
              <span>
                {match.ticketsSold} tickets · {money(match.revenue)}
              </span>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

export default function DashboardKPI() {
  const { user } = useAuth();
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState(null);
  const requestKey = user?.id + ":" + attempt;
  const report = result?.key === requestKey ? result : null;
  const loading = Boolean(reportEndpoint && !report);
  const config = report?.config;
  const error = report?.error ?? "";

  useEffect(() => {
    if (!reportEndpoint) return;
    let active = true;
    getReport()
      .then((d) => {
        if (!active) return;
        const url = new URL(d.embedUrl);
        if (
          url.protocol !== "https:" ||
          url.hostname !== "app.powerbi.com" ||
          !d.reportId ||
          !d.embedToken ||
          !Number.isFinite(Date.parse(d.expiration)) ||
          Date.parse(d.expiration) <= Date.now()
        )
          throw new Error("Invalid or expired Power BI configuration");
        setResult({ key: requestKey, config: d });
      })
      .catch(() => {
        if (active)
          setResult({
            key: requestKey,
            error:
              "Report unavailable. Check the Power BI publication and server configuration.",
          });
      });
    return () => {
      active = false;
    };
  }, [requestKey]);
  useEffect(() => {
    if (!config) return;
    const t = setTimeout(
      () => retry((n) => n + 1),
      Math.max(1000, Date.parse(config.expiration) - Date.now() - 60000),
    );
    return () => clearTimeout(t);
  }, [config]);
  return (
    <section className="grid gap-5">
      <div>
        <p className="mb-1 text-legend font-bold tracking-[0.12em] text-brand">
          FOOTPASS / BUSINESS INTELLIGENCE
        </p>
        <h1 className="mb-1">KPI dashboard</h1>
        <p className="text-meta text-muted-foreground">
          Power BI report · Ticket sales and official resale analytics
        </p>
      </div>
      {user?.role === "ADMIN" && <Summary />}
      <Card as="section" className="grid gap-3">
        <h2 className="m-0">Interactive report</h2>
        {!reportEndpoint && (
          <p className="text-meta text-muted-foreground">
            The PBIX file is stored in bi/. The supplied backend does not include a Power
            BI Embed API. Configure publishing and server integration before enabling this
            report.
          </p>
        )}
        <Status
          state={{ loading, error, refresh: () => retry((n) => n + 1) }}
          layout="detail"
          subject="report"
        />
        {config && (
          <PowerBIEmbed
            cssClassName="w-full h-[min(80vh,900px)] min-h-[480px] rounded-control border border-divider bg-soft [&_iframe]:size-full [&_iframe]:border-0"
            embedConfig={{
              type: "report",
              id: config.reportId,
              embedUrl: config.embedUrl,
              accessToken: config.embedToken,
              tokenType: models.TokenType.Embed,
              permissions: models.Permissions.Read,
              viewMode: models.ViewMode.View,
              settings: {
                panes: {
                  filters: { visible: true },
                  pageNavigation: { visible: true },
                },
              },
            }}
            eventHandlers={
              new Map([
                [
                  "error",
                  () =>
                    setResult((current) =>
                      current?.key === requestKey
                        ? { ...current, error: "Power BI could not load. Try again." }
                        : current,
                    ),
                ],
              ])
            }
          />
        )}
      </Card>
      <Card as="section" className="grid gap-2">
        <h2 className="m-0">Original report pages</h2>
        <ol className="list-inside list-decimal space-y-1.5 text-meta text-ink-soft">
          {pages.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
      </Card>
    </section>
  );
}
