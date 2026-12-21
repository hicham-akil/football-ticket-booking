import { createPath, Navigate, useLocation } from "react-router-dom";
import { LOGIN_ROUTE } from "./Routes.jsx";
import { Unauthorized } from "../pages/Unauthorized.jsx";
import { useAuth } from "../../features/auth/hooks/AuthContext.jsx";

export function ProtectedRoute({ roles, children }) {
  const { user, signedOutKey } = useAuth();
  const location = useLocation();
  return !user ? (
    <Navigate
      to={LOGIN_ROUTE}
      replace
      state={signedOutKey === location.key ? null : { from: createPath(location) }}
    />
  ) : roles && !roles.includes(user.role) ? (
    <Unauthorized />
  ) : (
    children
  );
}
