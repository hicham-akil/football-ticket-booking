import React, { useState } from "react";
import { Link } from "react-router-dom";
import { KPI_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { ResourceManager } from "../components/ResourceManager.jsx";
import { Zones } from "../components/Zones.jsx";
import { Teams } from "../components/Teams.jsx";
import { MatchesAdmin } from "../components/MatchesAdmin.jsx";
import { QRVerification } from "../components/QRVerification.jsx";
import { buttonStyle, Button } from "../../../shared/ui/button.jsx";

export function AdminDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState("stadiums");
  const tabs = [
    ["stadiums", "Stadiums"],
    ["zones", "Zones"],
    ["teams", "Teams"],
    ["qr", "QR check-in"],
    ...(user.role === "ADMIN"
      ? [
          ["matches", "Matches and pricing"],
          ["competitions", "Competitions"],
          ["users", "Users"],
        ]
      : []),
  ];
  return (
    <>
      <h1>{user.role === "ADMIN" ? "Administration" : "Management"}</h1>
      <div className="flex flex-wrap items-center gap-3">
        {tabs.map(([v, label]) => (
          <Button key={v} secondary={tab !== v} onClick={() => setTab(v)}>
            {label}
          </Button>
        ))}
        <Link className={buttonStyle(true)} to={KPI_ROUTE}>
          Power BI
        </Link>
      </div>
      {tab === "qr" ? (
        <QRVerification />
      ) : tab === "zones" ? (
        <Zones />
      ) : tab === "teams" ? (
        <Teams />
      ) : tab === "matches" ? (
        <MatchesAdmin />
      ) : (
        <ResourceManager key={tab} resource={tab} />
      )}
    </>
  );
}
