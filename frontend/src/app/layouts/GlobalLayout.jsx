import { Outlet } from "react-router-dom";
import { NavBar } from "../navigation/NavBar.jsx";

import { useAuth } from "../../features/auth/hooks/AuthContext.jsx";
import { get } from "../../shared/api/services.js";
import { profilePath } from "../../features/auth/api/userService.js";
import { Button } from "../../shared/ui/button.jsx";
import { useAction } from "../../shared/hooks/useAction.js";

export function GlobalLayout() {
  const { warning, user } = useAuth();
  const retry = useAction();

  return (
    <div className="fp-canvas min-h-screen flex flex-col">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:p-3">
        Skip to content
      </a>
      <NavBar />
      <main id="main-content" tabIndex={-1} className="fp-shell flex-1 min-w-0">
        {warning && (
          <p role="alert">
            {warning}{" "}
            {user && (
              <Button
                disabled={retry.busy}
                onClick={() => retry.run(() => get(profilePath))}
              >
                Retry session
              </Button>
            )}
          </p>
        )}
        <Outlet />
      </main>
      <footer className="mt-auto border-t border-divider p-6 text-meta text-center text-muted-foreground">
        FootPass · Official tickets · Simulated payment
      </footer>
    </div>
  );
}
