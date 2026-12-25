import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  MapPin,
  QrCode,
  SlidersHorizontal,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import { KPI_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { ResourceManager } from "../components/ResourceManager.jsx";
import { Zones } from "../components/Zones.jsx";
import { Teams } from "../components/Teams.jsx";
import { MatchesAdmin } from "../components/MatchesAdmin.jsx";
import { QRVerification } from "../components/QRVerification.jsx";
import { buttonVariants, Button } from "../../../shared/ui/button.jsx";

export function AdminDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState("stadiums");
  const tabs = [
    ["stadiums", "Stadiums", MapPin],
    ["zones", "Zones", SlidersHorizontal],
    ["teams", "Teams", Trophy],
    ["qr", "QR check-in", QrCode],
    ...(user.role === "ADMIN"
      ? [
          ["matches", "Matches and pricing", CalendarDays],
          ["competitions", "Competitions", Ticket],
          ["users", "Users", Users],
        ]
      : []),
  ];
  return (
    <section>
      <h1>{user.role === "ADMIN" ? "Administration" : "Management"}</h1>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {tabs.map(([v, label, Icon]) => (
          <Button
            key={v}
            variant={tab === v ? "primary" : "outline"}
            onClick={() => setTab(v)}
          >
            <Icon aria-hidden="true" />
            {label}
          </Button>
        ))}
        <Link className={buttonVariants({ variant: "outline" })} to={KPI_ROUTE}>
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
    </section>
  );
}
