import { createPath, matchPath } from "react-router-dom";
import { HOME_ROUTE, LOGIN_ROUTE } from "./Routes.jsx";

// Only successful layouts can record a destination. Scope it to this tab and account.
const key = (id) => "footpass.lastPage." + (id ?? "guest");
export function rememberPage(location, id) {
  if (matchPath(LOGIN_ROUTE, location.pathname)) return;
  try {
    sessionStorage.setItem(key(id), createPath(location));
  } catch {
    // Storage may be disabled. Error screens can still return home.
  }
}
export function lastPage(id) {
  try {
    return sessionStorage.getItem(key(id)) || HOME_ROUTE;
  } catch {
    return HOME_ROUTE;
  }
}
