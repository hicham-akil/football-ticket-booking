import { createPath, Navigate, useLocation } from "react-router-dom";
import { GlobalLayout } from "../layouts/GlobalLayout.jsx";
import { LOGIN_ROUTE } from "./Routes.jsx";
import { Unauthorized } from "../pages/Unauthorized.jsx";
import { useAuth } from "../../features/auth/hooks/AuthContext.jsx";

export function ProtectedRoute({ roles, allowGuest = false }) {
  const { user, signedOutKey } = useAuth();
  const location = useLocation();
  return !user && !allowGuest ? (
    <Navigate
      to={LOGIN_ROUTE}
      replace
      state={signedOutKey === location.key ? null : { from: createPath(location) }}
    />
  ) : user && roles && !roles.includes(user.role) ? (
    <Unauthorized key={location.key} />
  ) : (
    <GlobalLayout />
  );
}
