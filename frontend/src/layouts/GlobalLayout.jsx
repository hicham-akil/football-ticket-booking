import React from "react";
import { Outlet } from "react-router-dom";
import { NavBar } from "../components/shared/NavBar.jsx";

import { useAuth } from "../context/AuthContext.jsx";
import { get } from "../utils/services.js";
import { profilePath } from "../utils/services/userService.js";
import { Button } from "../components/ui/button.jsx";
import { useAction } from "../hooks/useAction.js";

export function GlobalLayout() {
  const { warning, user } = useAuth();
  const retry = useAction();
  return (
    <>
      <NavBar />
      <main className="m-auto min-h-[80vh] max-w-[1320px] px-6 pt-[22px] pb-[30px] max-[761px]:px-3 max-[761px]:pb-[18px]">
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
      <footer className="mt-[25px] bg-[#0d1b2a] p-[25px] text-center text-[#b8c0cc]">
        FootPass · Official tickets · Simulated payment
      </footer>
    </>
  );
}
