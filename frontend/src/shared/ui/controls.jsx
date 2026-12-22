import { useAnimate, useReducedMotion } from "motion/react";
import { FieldError } from "./FieldError.jsx";
import { cloneElement, forwardRef, useEffect, useId, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib/utils.js";

export const controlStyle =
  "w-full min-w-0 rounded-control border border-divider hover:border-subdued disabled:hover:border-divider focus:border-ink bg-background px-[11px] text-foreground text-(length:--fp-entry-size) min-h-(--fp-control-height) placeholder:text-muted-foreground disabled:opacity-60 disabled:cursor-not-allowed user-invalid:border-(--fp-invalid)! user-invalid:ring-2 user-invalid:ring-danger/20 aria-invalid:border-(--fp-invalid)! aria-invalid:ring-2 aria-invalid:ring-danger/20";

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input
      data-slot="input"
      ref={ref}
      className={cn(controlStyle, className)}
      {...props}
    />
  );
});
export const NativeSelect = forwardRef(function NativeSelect(
  { className, ...props },
  ref,
) {
  return (
    <span className="relative block min-w-0">
      <select
        data-slot="native-select"
        ref={ref}
        className={cn(controlStyle, "appearance-none pr-9", className)}
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        size={16}
        className="pointer-events-none absolute text-ink-soft right-3 top-1/2 -translate-y-1/2"
      />
    </span>
  );
});
export function Field({ label, hint, error, submitCount = 0, children, className }) {
  const [scope, animate] = useAnimate();
  const reduced = useReducedMotion();
  const previous = useRef(0);
  useEffect(() => {
    const submitted = submitCount > previous.current;
    previous.current = submitCount;
    if (submitted && error && !reduced) {
      const animation = animate(
        scope.current,
        { x: [0, -3, 3, -2, 2, 0] },
        { duration: 0.2 },
      );
      return () => animation.cancel();
    }
  }, [submitCount, error, reduced, animate, scope]);
  const generated = useId(),
    id = children.props.id ?? generated;
  return (
    <div data-slot="field" className={cn("min-w-0 text-meta", className)}>
      <label className="mt-0 mb-label font-medium" htmlFor={id}>
        {label}
      </label>
      <div ref={scope}>
        {cloneElement(children, {
          id,
          "aria-invalid": error ? true : children.props["aria-invalid"],
          "aria-describedby":
            [
              children.props["aria-describedby"],
              hint && id + "-hint",
              error && id + "-error",
            ]
              .filter(Boolean)
              .join(" ") || undefined,
        })}
      </div>
      {hint && (
        <p id={id + "-hint"} className="pt-1.5 text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={id + "-error"}>{error}</FieldError>
    </div>
  );
}
