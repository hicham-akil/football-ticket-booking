import { Card } from "../../../shared/ui/card.jsx";
import { useState, useEffect } from "react";
import { models } from "powerbi-client";
import { PowerBIEmbed } from "powerbi-client-react";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { reportEndpoint, getReport } from "../api/adminService.js";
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
const metrics = [
  "Revenue",
  "Tickets sold",
  "Occupancy rate",
  "Cancellation rate",
  "Tickets resold",
  "Resale rate",
];

export default function DashboardKPI() {
  const { user } = useAuth();
  const [config, setConfig] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [attempt, retry] = useState(0);
  useEffect(() => {
    if (!reportEndpoint) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    setConfig(null);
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
        setConfig(d);
      })
      .catch(() => {
        if (active)
          setError(
            "Report unavailable. Check the Power BI publication and server configuration.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, user?.id]);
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {metrics.map((metric) => (
          <Card className="p-4 text-meta font-semibold text-brand" key={metric}>
            {metric}
          </Card>
        ))}
      </div>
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
              new Map([["error", () => setError("Power BI could not load. Try again.")]])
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
