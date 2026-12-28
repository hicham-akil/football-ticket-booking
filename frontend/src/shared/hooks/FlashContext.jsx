import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, CheckCircle2, CircleAlert, Info, X } from "lucide-react";
import { Button } from "../ui/button.jsx";
import { cn } from "../lib/utils.js";

const FlashContext = createContext({
  show: () => {},
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {},
  dismiss: () => {},
  setDialogs: () => {},
});

export const FLASH_DURATION = 3000;

export function flashMotionProps(reduced) {
  return {
    initial: reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: reduced
      ? { opacity: 0, transition: { duration: 0.1 } }
      : {
          opacity: 0,
          y: 6,
          scale: 0.98,
          transition: { duration: 0.14, ease: "easeIn" },
        },
    transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
  };
}

const toneStyles = {
  info: {
    icon: Info,
    badge: "bg-blue-50 text-blue-800",
    border: "border-blue-200",
  },
  success: {
    icon: CheckCircle2,
    badge: "bg-success-soft text-success",
    border: "border-success/25",
  },
  warning: {
    icon: AlertTriangle,
    badge: "bg-warning-soft text-warning",
    border: "border-warning/25",
  },
  error: {
    icon: CircleAlert,
    badge: "bg-danger-soft text-danger",
    border: "border-danger/25",
  },
};

export function FlashProvider({ children }) {
  const [items, setItems] = useState([]);
  const [dialogs, setDialogs] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(1);
  const reduced = useReducedMotion();

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (message, { tone = "info", duration = FLASH_DURATION } = {}) => {
      if (!message) return;
      const id = nextId.current++;
      setItems((current) => [
        ...current
          .filter((item) => item.message !== message || item.tone !== tone)
          .slice(-3),
        { id, message, tone },
      ]);
      if (duration > 0) {
        const timer = setTimeout(() => dismiss(id), duration);
        timers.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      for (const timer of activeTimers.values()) clearTimeout(timer);
      activeTimers.clear();
    };
  }, []);

  useEffect(() => {
    // Native validation still blocks submission. Report only the first invalid
    // field, after React's field-specific validation handlers have run.
    let pending;
    function invalid(event) {
      const input = event.target;
      if (!input.form) return;
      event.preventDefault();
      if (pending) return;
      pending = setTimeout(() => {
        pending = null;
        if (!input.isConnected || input.validity.valid) return;
        input.focus();
        const validity = input.validity;
        const message = validity.customError
          ? input.validationMessage
          : validity.valueMissing
            ? "Please fill in this field."
            : validity.typeMismatch && input.type === "email"
              ? "Enter a valid email address."
              : validity.patternMismatch && input.type === "tel"
                ? "Enter a phone number in international format, for example +212612345678."
                : validity.rangeUnderflow
                  ? "Enter a value of at least " + input.min + "."
                  : validity.rangeOverflow
                    ? "Enter a value of at most " + input.max + "."
                    : validity.tooShort
                      ? "Enter at least " + input.minLength + " characters."
                      : "Check the format of this field.";
        show(message, { tone: "error" });
      }, 0);
    }
    document.addEventListener("invalid", invalid, true);
    return () => {
      document.removeEventListener("invalid", invalid, true);
      clearTimeout(pending);
    };
  }, [show]);

  const value = useMemo(
    () => ({
      show,
      dismiss,
      setDialogs,
      success: (message, options) => show(message, { ...options, tone: "success" }),
      error: (message, options) => show(message, { ...options, tone: "error" }),
      warning: (message, options) => show(message, { ...options, tone: "warning" }),
      info: (message, options) => show(message, { ...options, tone: "info" }),
    }),
    [show, dismiss],
  );

  return (
    <FlashContext.Provider value={value}>
      {children}
      {createPortal(
        <div
          aria-label="Notifications"
          className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2 max-tablet:inset-x-3.5 max-tablet:bottom-4 max-tablet:w-auto max-tablet:max-w-none"
        >
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const {
                icon: Icon,
                badge,
                border,
              } = toneStyles[item.tone] ?? toneStyles.info;
              const isError = item.tone === "error";
              return (
                <motion.div
                  key={item.id}
                  layout={!reduced}
                  role="status"
                  aria-live={isError ? "assertive" : "polite"}
                  {...flashMotionProps(reduced)}
                  className={cn(
                    "pointer-events-auto relative overflow-hidden flex items-center gap-3 rounded-panel border bg-canvas p-3 shadow-overlay will-change-[transform,opacity]",
                    border,
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-control",
                      badge,
                    )}
                  >
                    <Icon size={16} />
                  </span>
                  <p className="min-w-0 flex-1 text-meta font-medium text-ink wrap-anywhere">
                    {item.message}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Dismiss notification"
                    onClick={() => dismiss(item.id)}
                    className="size-8 shrink-0 text-muted-foreground hover:text-ink"
                  >
                    <X size={15} aria-hidden="true" />
                  </Button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>,
        dialogs.at(-1) ?? document.body,
      )}
    </FlashContext.Provider>
  );
}

export function useFlash() {
  return useContext(FlashContext);
}
