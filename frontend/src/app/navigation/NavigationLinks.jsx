import { Link, matchPath, useLocation } from "react-router-dom";
import { STAFF_ROLES } from "../../features/auth/hooks/AuthContext.jsx";
import {
  HOME_ROUTE,
  MATCHES_ROUTE,
  MATCH_DETAILS_ROUTE,
  MARKETPLACE_ROUTE,
  RESALE_DETAILS_ROUTE,
  CART_ROUTE,
  MY_ORDERS_ROUTE,
  MY_TICKETS_ROUTE,
  TICKET_DETAILS_ROUTE,
  MY_LISTINGS_ROUTE,
  PROFILE_ROUTE,
  ADMIN_ROUTE,
  KPI_ROUTE,
} from "../routes/Routes.jsx";

const publicLinks = [
  { label: "Matches", to: MATCHES_ROUTE, related: [HOME_ROUTE, MATCH_DETAILS_ROUTE] },
  { label: "Resale", to: MARKETPLACE_ROUTE, related: [RESALE_DETAILS_ROUTE] },
];
const supporterLinks = [
  { label: "Cart", to: CART_ROUTE },
  { label: "Orders", to: MY_ORDERS_ROUTE },
  { label: "Tickets", to: MY_TICKETS_ROUTE, related: [TICKET_DETAILS_ROUTE] },
  { label: "Listings", to: MY_LISTINGS_ROUTE },
];
const staffLinks = [
  { label: "Management", to: ADMIN_ROUTE },
  { label: "KPI", to: KPI_ROUTE },
];

export function NavigationLinks({ user }) {
  const { pathname } = useLocation();
  const links = [...publicLinks];
  if (user?.role === "SUPPORTER") links.push(...supporterLinks);
  if (STAFF_ROLES.includes(user?.role)) links.push(...staffLinks);
  if (user) links.push({ label: "Profile", to: PROFILE_ROUTE });

  return links.map(({ label, to, related = [] }) => {
    const current = matchPath(to, pathname)
      ? "page"
      : related.some((route) => matchPath(route, pathname))
        ? "location"
        : undefined;
    return (
      <Link
        key={to}
        to={to}
        aria-current={current}
        className={`inline-flex items-center rounded-control px-[11px] min-h-[34px] text-meta font-medium max-[901px]:min-h-touch ${
          current
            ? "bg-soft text-ink"
            : "text-on-dark hover:bg-subdued/20 hover:text-canvas"
        }`}
      >
        {label}
      </Link>
    );
  });
}
