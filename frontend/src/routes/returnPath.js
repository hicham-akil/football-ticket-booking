import { matchPath, parsePath } from "react-router-dom";

// History state can be edited independently of the links that created it.
export function returnPath(from, allowedRoutes, fallback) {
  if (typeof from !== "string" || /[\x00-\x1f\x7f\\]/.test(from)) return fallback;
  const { pathname } = parsePath(from);
  if (!pathname || !/^\/(?!\/)/.test(pathname)) return fallback;

  // Reject ambiguous path segments before the browser can normalize them.
  if (/%2e|%2f|%5c|\/\.{1,2}(?:\/|$)/i.test(pathname)) return fallback;
  return allowedRoutes.some((route) => matchPath(route, pathname))
    ? from
    : fallback;
}
