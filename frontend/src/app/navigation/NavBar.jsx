import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, LogIn, X } from "lucide-react";
import { HOME_ROUTE } from "../routes/Routes.jsx";
import { useAuth } from "../../features/auth/hooks/AuthContext.jsx";
import { Button, buttonVariants } from "../../shared/ui/button.jsx";
import { NavigationLinks } from "./NavigationLinks.jsx";
import { LogoutButton } from "../../features/auth/components/LogoutButton.jsx";
import { SignInLink } from "../../features/auth/components/SignInLink.jsx";

export function NavBar() {
  const { user } = useAuth();
  const location = useLocation();
  return (
    <nav
      aria-label="Main"
      className="fp-shell flex flex-wrap items-center justify-between gap-3 pt-4"
    >
      <Link to={HOME_ROUTE} className="text-wordmark font-extrabold tracking-wordmark">
        Foot<span className="text-brand">Pass</span>
      </Link>
      <MenuPanel key={location.key + ":" + user?.role} user={user} />
    </nav>
  );
}
function MenuPanel({ user }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef(null);
  const Icon = expanded ? X : Menu;
  return (
    <div
      className="flex flex-wrap items-center gap-0.5 rounded-panel border border-divider bg-canvas p-1 max-[901px]:w-full"
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          setExpanded(false);
          toggle.current.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
      }}
    >
      <Button
        ref={toggle}
        type="button"
        variant="ghost"
        aria-controls="main-links"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="hidden max-[901px]:inline-flex mr-auto"
      >
        <Icon aria-hidden="true" />
        Menu
      </Button>
      <div
        id="main-links"
        className={
          "flex flex-wrap gap-0.5 max-[901px]:order-last max-[901px]:w-full max-[901px]:grid-cols-2 " +
          (expanded ? "max-[901px]:grid" : "max-[901px]:hidden")
        }
      >
        <NavigationLinks user={user} />
      </div>
      {user ? (
        <LogoutButton />
      ) : (
        <SignInLink className={buttonVariants({ size: "sm" })}>
          <LogIn aria-hidden="true" />
          Sign in
        </SignInLink>
      )}
    </div>
  );
}
