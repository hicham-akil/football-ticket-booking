import { PaymentCapabilities } from "../../shared/hooks/paymentCapabilities.js";
import { useData } from "../../shared/hooks/useData.js";
import { useEffect } from "react";
import { rememberPage } from "../routes/lastPage.js";
import { Outlet, useLocation } from "react-router-dom";
import { NavBar } from "../navigation/NavBar.jsx";

import { useAuth } from "../../features/auth/hooks/AuthContext.jsx";
import { get } from "../../shared/api/services.js";
import { profilePath } from "../../features/auth/api/userService.js";
import { Button } from "../../shared/ui/button.jsx";
import { useAction } from "../../shared/hooks/useAction.js";

export function GlobalLayout() {
  const { warning, user } = useAuth();
  const location = useLocation();
  useEffect(() => {
    rememberPage(location, user?.id);
  }, [location, user?.id]);
  const mode = useData("/payments/capabilities", { publicOnly: true });
  const sandbox = mode.data?.sandbox === true;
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
        {!sandbox && (!user || user.role === "SUPPORTER") && (
          <p role="status" className="mb-4 rounded-control bg-soft p-3 text-meta">
            {mode.loading
              ? "Checking payment availability…"
              : "Checkout is unavailable. You can still browse matches."}
            {!mode.loading && (
              <Button variant="outline" className="ml-3" onClick={mode.refresh}>
                Check again
              </Button>
            )}
          </p>
        )}
        <PaymentCapabilities.Provider value={sandbox}>
          <Outlet />
        </PaymentCapabilities.Provider>
      </main>
      <footer className="mt-auto border-t border-divider p-6 text-meta text-center text-muted-foreground">
        FootPass · Official tickets{sandbox && " · Simulated payment"}
      </footer>
    </div>
  );
}
