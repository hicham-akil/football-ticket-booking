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
    <>
      <NavBar />
      <main className="m-auto min-h-[80vh] max-w-330 px-6 pt-5.5 pb-7.5 max-[761px]:px-3 max-[761px]:pb-[18px]">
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
      <footer className="mt-[25px] bg-legacy-footer p-[25px] text-center text-legacy-footer-text">
        FootPass · Official tickets · Simulated payment
      </footer>
    </>
  );
}
