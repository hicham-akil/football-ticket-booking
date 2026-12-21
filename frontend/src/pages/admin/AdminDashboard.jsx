import React, { useState } from "react";
import { Link } from "react-router-dom";
import { KPI_ROUTE } from "../../routes/Routes.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { ResourceManager } from "../../components/shared/admin/ResourceManager.jsx";
import { Zones } from "../../components/shared/admin/Zones.jsx";
import { Teams } from "../../components/shared/admin/Teams.jsx";
import { MatchesAdmin } from "../../components/shared/admin/MatchesAdmin.jsx";
import { QRVerification } from "../../components/shared/admin/QRVerification.jsx";
import { buttonStyle, Button } from "../../components/ui/button.jsx";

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
