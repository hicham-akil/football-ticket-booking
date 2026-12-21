import React from "react";
import { Route, Routes, Navigate, useLocation } from "react-router-dom";
import { returnPath } from "./returnPath.js";
import {
  HOME_ROUTE,
  MATCHES_ROUTE,
  MATCH_DETAILS_ROUTE,
  MARKETPLACE_ROUTE,
  RESALE_DETAILS_ROUTE,
  LOGIN_ROUTE,
  CART_ROUTE,
  MY_ORDERS_ROUTE,
  MY_TICKETS_ROUTE,
  TICKET_DETAILS_ROUTE,
  MY_LISTINGS_ROUTE,
  PROFILE_ROUTE,
  ADMIN_ROUTE,
  KPI_ROUTE,
  NOT_FOUND_ROUTE,
} from "./Routes.jsx";
import { ProtectedRoute } from "./ProtectedRoute.jsx";
import { NotFound } from "../pages/NotFound.jsx";
import { GlobalLayout } from "../layouts/GlobalLayout.jsx";
import { STAFF_ROLES, useAuth } from "../../features/auth/hooks/AuthContext.jsx";
import { LoginRegister } from "../../features/auth/pages/LoginRegister.jsx";
import { Profile } from "../../features/auth/pages/Profile.jsx";
import { Catalogue } from "../../features/matches/pages/Catalogue.jsx";
import { MatchDetails } from "../../features/matches/pages/MatchDetails.jsx";
import { Cart } from "../../features/orders/pages/Cart.jsx";
import { MyOrders } from "../../features/orders/pages/MyOrders.jsx";
import { MyTickets } from "../../features/tickets/pages/MyTickets.jsx";
import { TicketDetails } from "../../features/tickets/pages/TicketDetails.jsx";
import { Marketplace } from "../../features/resale/pages/Marketplace.jsx";
import { ResaleDetails } from "../../features/resale/pages/ResaleDetails.jsx";
import { MyListings } from "../../features/resale/pages/MyListings.jsx";
import { AdminDashboard } from "../../features/admin/pages/AdminDashboard.jsx";

const DashboardKPI = React.lazy(
  () => import("../../features/admin/pages/DashboardKPI.jsx"),
);

const supporterDestinations = [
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
];
const staffDestinations = [ADMIN_ROUTE, KPI_ROUTE, PROFILE_ROUTE];

function LoginRoute() {
  const { user } = useAuth();
  const { state } = useLocation();
  if (!user) return <LoginRegister />;

  const staff = STAFF_ROLES.includes(user.role);
  const allowed = staff
    ? staffDestinations
    : user.role === "SUPPORTER"
      ? supporterDestinations
      : [PROFILE_ROUTE];
  const destination = returnPath(
    state?.from,
    allowed,
    staff ? ADMIN_ROUTE : MATCHES_ROUTE,
  );
  return <Navigate to={destination} replace state={{ selection: state?.selection }} />;
}

export function Router() {
  return (
    <Routes>
      <Route element={<GlobalLayout />}>
        <Route path={HOME_ROUTE} element={<Catalogue />} />
        <Route path={MATCHES_ROUTE} element={<Catalogue />} />
        <Route path={MATCH_DETAILS_ROUTE} element={<MatchDetails />} />
        <Route path={MARKETPLACE_ROUTE} element={<Marketplace />} />
        <Route path={RESALE_DETAILS_ROUTE} element={<ResaleDetails />} />
        <Route path={LOGIN_ROUTE} element={<LoginRoute />} />
        <Route
          path={CART_ROUTE}
          element={
            <ProtectedRoute roles={["SUPPORTER"]}>
              <Cart />
            </ProtectedRoute>
          }
        />
        <Route
          path={MY_ORDERS_ROUTE}
          element={
            <ProtectedRoute roles={["SUPPORTER"]}>
              <MyOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path={MY_TICKETS_ROUTE}
          element={
            <ProtectedRoute roles={["SUPPORTER"]}>
              <MyTickets />
            </ProtectedRoute>
          }
        />
        <Route
          path={TICKET_DETAILS_ROUTE}
          element={
            <ProtectedRoute roles={["SUPPORTER"]}>
              <TicketDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path={MY_LISTINGS_ROUTE}
          element={
            <ProtectedRoute roles={["SUPPORTER"]}>
              <MyListings />
            </ProtectedRoute>
          }
        />
        <Route
          path={PROFILE_ROUTE}
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path={ADMIN_ROUTE}
          element={
            <ProtectedRoute roles={STAFF_ROLES}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path={KPI_ROUTE}
          element={
            <ProtectedRoute roles={STAFF_ROLES}>
              <React.Suspense fallback={<p>Loading…</p>}>
                <DashboardKPI />
              </React.Suspense>
            </ProtectedRoute>
          }
        />
        <Route path={NOT_FOUND_ROUTE} element={<NotFound />} />
      </Route>
    </Routes>
  );
}
