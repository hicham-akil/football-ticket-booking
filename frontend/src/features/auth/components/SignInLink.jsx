import { createPath, Link, useLocation } from "react-router-dom";
import { HOME_ROUTE, LOGIN_ROUTE } from "../../../app/routes/Routes.jsx";

export function SignInLink({ children, className, selection }) {
  const location = useLocation();
  const onLogin = location.pathname === LOGIN_ROUTE;
  const contextual = location.pathname !== HOME_ROUTE;
  const state = onLogin ? location.state : { from: createPath(location), selection };
  return (
    <Link
      className={className}
      to={LOGIN_ROUTE}
      aria-current={onLogin ? "page" : undefined}
      replace={contextual}
      state={contextual ? state : null}
    >
      {children}
    </Link>
  );
}
