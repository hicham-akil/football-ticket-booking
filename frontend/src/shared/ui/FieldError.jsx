import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CircleAlert } from "lucide-react";

export function FieldError({ id, children }) {
  const reduced = useReducedMotion();
  const hidden = reduced ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 };
  return (
    <AnimatePresence>
      {children && (
        <motion.div
          id={id}
          role="alert"
          initial={hidden}
          animate={reduced ? { opacity: 1 } : { opacity: 1, height: "auto", y: 0 }}
          exit={hidden}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="overflow-hidden text-meta text-danger"
        >
          <div className="flex items-start gap-1.5 pt-1.5">
            <CircleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span className="min-w-0 wrap-anywhere">{children}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
