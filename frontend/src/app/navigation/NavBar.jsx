import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { HOME_ROUTE } from "../routes/Routes.jsx";
import { useAuth } from "../../features/auth/hooks/AuthContext.jsx";
import { Button, buttonStyle } from "../../shared/ui/button.jsx";
import { NavigationLinks } from "./NavigationLinks.jsx";
import { LogoutButton } from "../../features/auth/components/LogoutButton.jsx";
import { SignInLink } from "../../features/auth/components/SignInLink.jsx";

export function NavBar() {
  const { user } = useAuth();
  const location = useLocation();
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef(null);

  useEffect(() => {
    setExpanded(false);
  }, [location.key, user?.role]);

  return (
    <nav
      aria-label="Main"
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          setExpanded(false);
          toggle.current.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
      }}
      className="sticky top-3 z-10 mx-auto mt-4 flex max-w-[1320px] flex-wrap items-center gap-actions rounded-panel border border-solid border-line bg-panel px-4 py-1 max-[901px]:static max-[901px]:mx-3 max-[901px]:my-2 max-[901px]:px-3"
    >
      <Link
        className="mr-auto text-wordmark font-extrabold tracking-wordmark text-canvas [&_span]:text-highlight"
        to={HOME_ROUTE}
      >
        Foot<span>Pass</span>
      </Link>
      <Button
        unstyled
        ref={toggle}
        type="button"
        aria-controls="main-links"
        aria-expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
        className="hidden min-h-touch cursor-pointer rounded-control border border-solid border-subdued bg-transparent px-3 text-control text-canvas max-[901px]:block"
      >
        Menu
      </Button>
      <div
        id="main-links"
        className={`flex flex-wrap gap-0.5 p-1 max-[901px]:order-last max-[901px]:w-full ${
          expanded ? "" : "max-[901px]:hidden"
        }`}
      >
        <NavigationLinks user={user} />
      </div>
      {user ? (
        <LogoutButton />
      ) : (
        <SignInLink className={buttonStyle()}>Sign in</SignInLink>
      )}
    </nav>
  );
}
