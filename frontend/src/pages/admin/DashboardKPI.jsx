import { cardStyle } from "../../components/ui/card.js";
import React, { useState, useEffect } from "react";
import { models } from "powerbi-client";
import { PowerBIEmbed } from "powerbi-client-react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  reportEndpoint,
  getReport,
} from "../../utils/services/adminService.js";
import { Button } from "../../components/ui/button.jsx";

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
    <section className="[&_li]:my-[0.6rem] [&_h1]:mb-2">
      <p className="text-gold tracking-[0.15em] font-bold text-[0.8rem]">
        FOOTPASS / BUSINESS INTELLIGENCE
      </p>
      <h1>KPI dashboard</h1>
      <p>Power BI report · Ticket sales and official resale analytics</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3 my-6 [&>div]:my-0 [&>div]:text-gold">
        {metrics.map((m) => (
          <div className={cardStyle} key={m}>
            {m}
          </div>
        ))}
      </div>
      <section className={cardStyle}>
        <h2>Interactive report</h2>
        {!reportEndpoint && (
          <p>
            The PBIX file is stored in bi/. The supplied backend does not
            include a Power BI Embed API. Configure publishing and server
            integration before enabling this report.
          </p>
        )}
        {loading && <p role="status">Loading report…</p>}
        {error && (
          <>
            <p role="alert" className="text-[#fca5a5]">
              {error}
            </p>
            <Button onClick={() => retry((n) => n + 1)}>Try again</Button>
          </>
        )}
        {config && (
          <PowerBIEmbed
            cssClassName="w-full h-[min(80vh,900px)] min-h-[480px] bg-panel [&_iframe]:size-full [&_iframe]:border-0"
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
                  () => setError("Power BI could not load. Try again."),
                ],
              ])
            }
          />
        )}
      </section>
      <section className={cardStyle}>
        <h2>Original report pages</h2>
        <ol>
          {pages.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
      </section>
    </section>
  );
}
