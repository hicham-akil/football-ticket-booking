import { Link } from "react-router-dom";
import {
  ChartColumn,
  ChevronRight,
  ReceiptText,
  Settings,
  Tags,
  Ticket,
} from "lucide-react";
import { Card } from "../../../shared/ui/card.jsx";
import { Badge } from "../../../shared/ui/badge.jsx";
import { enumLabel } from "../../../shared/lib/formatters.js";
import {
  ADMIN_ROUTE,
  KPI_ROUTE,
  MY_LISTINGS_ROUTE,
  MY_ORDERS_ROUTE,
  MY_TICKETS_ROUTE,
} from "../../../app/routes/Routes.jsx";
import { STAFF_ROLES } from "../hooks/AuthContext.jsx";
import {
  currentSession,
  saveSession,
  sessionGeneration,
} from "../../../shared/api/axios.js";
import { useState } from "react";
import { useData } from "../../../shared/hooks/useData.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { profilePath, updateProfile } from "../api/userService.js";
import { ProfileForm } from "../components/ProfileForm.jsx";

const supporterShortcuts = [
  { to: MY_TICKETS_ROUTE, label: "My tickets", icon: Ticket },
  { to: MY_ORDERS_ROUTE, label: "My orders", icon: ReceiptText },
  { to: MY_LISTINGS_ROUTE, label: "My listings", icon: Tags },
];
const staffShortcuts = [
  { to: ADMIN_ROUTE, label: "Management", icon: Settings },
  { to: KPI_ROUTE, label: "KPI", icon: ChartColumn },
];

export function Profile() {
  const profileState = useData(profilePath),
    action = useAction(),
    flash = useFlash(),
    [notice, setNotice] = useState("");
  const profile = profileState.data ?? profileState.stale;
  const initials = profile
    ? [profile.firstName?.[0], profile.lastName?.[0]]
        .filter(Boolean)
        .join("")
        .toUpperCase() || "?"
    : "";
  const shortcuts = STAFF_ROLES.includes(profile?.role)
    ? staffShortcuts
    : supporterShortcuts;

  return (
    <section>
      <h1>My profile</h1>
      <Status state={profileState} layout="detail" subject="your profile" showStale />
      {profile && (
        <div className="grid items-start gap-5 min-[801px]:grid-cols-[260px_minmax(0,1fr)]">
          <Card as="aside" className="grid justify-items-center gap-2 text-center">
            <div
              aria-hidden="true"
              className="mb-1 grid size-24 place-items-center rounded-full bg-discovery text-price font-extrabold tracking-price text-ink"
            >
              {initials}
            </div>
            <strong className="text-subsection font-bold">
              {[profile.firstName, profile.lastName].filter(Boolean).join(" ")}
            </strong>
            <span className="text-meta text-muted-foreground [overflow-wrap:anywhere]">
              {profile.email}
            </span>
            {profile.role && <Badge className="mt-1">{enumLabel(profile.role)}</Badge>}
            <nav
              aria-label="Account shortcuts"
              className="mt-4 w-full divide-y divide-divider border-t border-divider text-left"
            >
              {shortcuts.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="flex items-center gap-2.5 py-3 text-meta font-medium text-ink hover:text-brand"
                >
                  <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-soft" />
                  <span className="flex-1">{label}</span>
                  <ChevronRight
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-muted-foreground"
                  />
                </Link>
              ))}
            </nav>
          </Card>
          <Card>
            <ProfileForm
              profile={profile}
              busy={action.busy}
              disabled={!profileState.data}
              onChange={() => setNotice("")}
              onSave={(data) =>
                action.run(async () => {
                  setNotice("");
                  const start = sessionGeneration();
                  const updated = await updateProfile(data);
                  if (start !== sessionGeneration()) return;
                  if (!updated?.id || updated.id !== currentSession()?.id)
                    throw new Error("Profile update could not be verified.");
                  if (data.password) {
                    saveSession(null, false, "Password updated. Sign in again.");
                    return;
                  }
                  saveSession({ ...currentSession(), ...updated }, true);
                  setNotice("Profile updated.");
                  flash.success("Your profile has been saved.");
                  profileState.refresh();
                })
              }
            />
            <ActionError action={action} />
            {action.busy && <Feedback>Saving profile…</Feedback>}
            <Feedback tone="success">{notice}</Feedback>
          </Card>
        </div>
      )}
    </section>
  );
}
