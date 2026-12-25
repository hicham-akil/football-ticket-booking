import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { Link, useLocation } from "react-router-dom";
import { Menu, LogIn, X } from "lucide-react";
import { HOME_ROUTE } from "../routes/Routes.jsx";
import { useAuth } from "../../features/auth/hooks/AuthContext.jsx";
import { Button, buttonVariants } from "../../shared/ui/button.jsx";
import { NavigationLinks } from "./NavigationLinks.jsx";
import { LogoutButton } from "../../features/auth/components/LogoutButton.jsx";
import { SignInLink } from "../../features/auth/components/SignInLink.jsx";

function Brand() {
  return (
    <Link to={HOME_ROUTE} className="text-wordmark font-extrabold tracking-wordmark">
      Foot<span className="text-brand">Pass</span>
    </Link>
  );
}

function AccountAction({ user }) {
  return user ? (
    <LogoutButton />
  ) : (
    <SignInLink className={buttonVariants({ size: "sm" })}>
      <LogIn aria-hidden="true" />
      Sign in
    </SignInLink>
  );
}

export function NavBar() {
  const { user } = useAuth();
  const location = useLocation();
  const [openedAt, setOpenedAt] = useState(null);
  const expanded = openedAt === location;
  const toggle = useRef(null);
  const dismiss = useCallback(() => setOpenedAt(null), []);

  return (
    <nav aria-label="Main">
      <div
        aria-hidden={expanded || undefined}
        className="fp-shell flex flex-wrap items-center justify-between gap-3 pt-4"
      >
        <Brand />
        <div className="flex flex-wrap items-center gap-1.5 rounded-panel border border-divider bg-canvas p-1 max-tablet:w-full">
          <Button
            ref={toggle}
            type="button"
            variant="ghost"
            aria-haspopup="dialog"
            aria-expanded={expanded}
            onClick={() => setOpenedAt(location)}
            className="hidden max-tablet:inline-flex mr-auto"
          >
            <Menu aria-hidden="true" />
            Menu
          </Button>
          <div className="flex flex-wrap items-center gap-1.5 max-tablet:hidden">
            {!expanded && <NavigationLinks user={user} />}
          </div>
          {!expanded && <AccountAction user={user} />}
        </div>
      </div>
      <AnimatePresence>
        {expanded && <NavigationDrawer user={user} toggle={toggle} onClose={dismiss} />}
      </AnimatePresence>
    </nav>
  );
}

function NavigationDrawer({ user, toggle, onClose }) {
  const dialog = useRef(null);
  const close = useRef(null);
  const reduced = useReducedMotion();
  const present = useIsPresent();

  useLayoutEffect(() => {
    if (!present) return;
    const element = dialog.current;
    const opener = toggle.current;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    const desktop = window.matchMedia("(min-width: 801px)");
    element.showModal();
    close.current.focus();
    root.style.overflow = "hidden";
    desktop.addEventListener("change", onClose);
    return () => {
      desktop.removeEventListener("change", onClose);
      root.style.overflow = overflow;
      element.close();
      opener?.focus({ preventScroll: true });
    };
  }, [present, toggle, onClose]);

  return (
    // Keep the closed dialog visible but inert during the exit animation.
    <dialog
      ref={dialog}
      aria-hidden={!present || undefined}
      aria-label="Navigation"
      inert={present ? undefined : ""}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed aria-hidden:block inset-0 z-50 m-0 h-dvh max-h-none w-full max-w-none bg-transparent text-ink backdrop:bg-transparent"
    >
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-black/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        transition={{ duration: 0.18 }}
      />
      <motion.div
        className="relative flex h-full w-[min(20rem,85vw)] flex-col gap-5 overflow-y-auto overscroll-contain border-r border-divider bg-canvas p-5 shadow-overlay"
        initial={{ x: reduced ? 0 : "-100%", opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: reduced ? 0 : "-100%", opacity: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      >
        <div className="flex items-center justify-between">
          <Brand />
          <Button
            ref={close}
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Menu"
            title="Close menu"
            aria-expanded="true"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        <div className="grid gap-1 [&_.sr-only]:not-sr-only">
          <NavigationLinks user={user} />
        </div>
        <div className="mt-auto flex justify-end border-t border-divider pt-4">
          <AccountAction user={user} />
        </div>
      </motion.div>
    </dialog>
  );
}
