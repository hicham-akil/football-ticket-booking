import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  TrendingUp,
  MapPin,
  QrCode,
  SlidersHorizontal,
  Ticket,
  Users,
} from "lucide-react";
import { KPI_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { ResourceManager } from "../components/ResourceManager.jsx";
import { TeamPopularity } from "../components/TeamPopularity.jsx";
import { Zones } from "../components/Zones.jsx";
import { QRVerification } from "../components/QRVerification.jsx";
import { buttonVariants, Button } from "../../../shared/ui/button.jsx";

const MatchesAdmin = lazy(() =>
  import("../components/MatchesAdmin.jsx").then((module) => ({
    default: module.MatchesAdmin,
  })),
);

export function AdminDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState("stadiums");
  const tabs = [
    ["stadiums", "Stadiums", MapPin],
    ["zones", "Zones", SlidersHorizontal],
    ["matches", "Matches and pricing", CalendarDays],
    ["ratings", "Team popularity", TrendingUp],
    ["qr", "QR check-in", QrCode],
    ...(user.role === "ADMIN"
      ? [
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
      {tab === "ratings" ? (
        <TeamPopularity />
      ) : tab === "qr" ? (
        <QRVerification />
      ) : tab === "zones" ? (
        <Zones />
      ) : tab === "matches" ? (
        <Suspense fallback={<p role="status">Loading matches and pricing…</p>}>
          <MatchesAdmin />
        </Suspense>
      ) : (
        <ResourceManager key={tab} resource={tab} />
      )}
    </section>
  );
}
