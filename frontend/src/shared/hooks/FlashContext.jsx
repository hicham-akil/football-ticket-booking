import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
});

const toneStyles = {
  info: {
    icon: Info,
    badge: "bg-soft text-ink-soft",
    border: "border-divider",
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
    (message, { tone = "info", duration = 4500 } = {}) => {
      if (!message) return;
      const id = nextId.current++;
      setItems((current) => [...current.slice(-3), { id, message, tone }]);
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

  const value = useMemo(
    () => ({
      show,
      dismiss,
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
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0.1 } }
                    : {
                        opacity: 0,
                        y: 6,
                        scale: 0.98,
                        transition: { duration: 0.14, ease: "easeIn" },
                      }
                }
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className={cn(
                  "pointer-events-auto flex items-center gap-3 rounded-panel border bg-canvas p-3 shadow-overlay will-change-[transform,opacity]",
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
      </div>
    </FlashContext.Provider>
  );
}

export function useFlash() {
  return useContext(FlashContext);
}
