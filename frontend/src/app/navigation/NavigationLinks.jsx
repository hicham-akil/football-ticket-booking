import { motion, useReducedMotion } from "motion/react";
import {
  Trophy,
  ArrowLeftRight,
  ShoppingCart,
  ReceiptText,
  Ticket,
  Tags,
  Settings,
  ChartColumn,
  UserRound,
} from "lucide-react";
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

const MenuLink = motion.create(Link);

const icons = {
  Matches: Trophy,
  Resale: ArrowLeftRight,
  Cart: ShoppingCart,
  Orders: ReceiptText,
  Tickets: Ticket,
  Listings: Tags,
  Management: Settings,
  KPI: ChartColumn,
  Profile: UserRound,
};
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
  const reduced = useReducedMotion();
  const { pathname } = useLocation();
  const links = [...publicLinks];
  if (!user) links.push(supporterLinks[0]);
  if (user?.role === "SUPPORTER") links.push(...supporterLinks);
  if (STAFF_ROLES.includes(user?.role)) links.push(...staffLinks);
  if (user) links.push({ label: "Profile", to: PROFILE_ROUTE });

  return links.map(({ label, to, related = [] }) => {
    const Icon = icons[label];
    const current = matchPath(to, pathname)
      ? "page"
      : related.some((route) => matchPath(route, pathname))
        ? "location"
        : undefined;
    return (
      <MenuLink
        whileTap={reduced ? undefined : { scale: 0.97 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        key={to}
        to={to}
        aria-current={current}
        title={label}
        className={`relative isolate inline-flex items-center gap-label whitespace-nowrap rounded-control px-2.75 min-h-(--fp-control-height) text-meta font-medium max-tablet:min-h-touch ${
          current
            ? "text-ink"
            : "text-ink-soft hover:bg-soft hover:text-ink motion-safe:transition-colors motion-safe:duration-200"
        }`}
      >
        {current && (
          <motion.span
            aria-hidden="true"
            layoutId={reduced ? undefined : "main-navigation-active"}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 -z-10 rounded-control bg-soft"
          />
        )}
        <Icon size={16} aria-hidden="true" />
        <span className={to === PROFILE_ROUTE ? "sr-only" : undefined}>{label}</span>
      </MenuLink>
    );
  });
}
