import { cloneElement, forwardRef, useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib/utils.js";

const control =
  "w-full min-w-0 rounded-control border border-input bg-background px-[11px] text-foreground text-(length:--fp-entry-size) min-h-(--fp-control-height) placeholder:text-muted-foreground disabled:opacity-60 disabled:cursor-not-allowed user-invalid:border-(--fp-invalid) aria-invalid:border-(--fp-invalid)";

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input data-slot="input" ref={ref} className={cn(control, className)} {...props} />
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
        className={cn(control, "appearance-none pr-9", className)}
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
      />
    </span>
  );
});
export function Field({ label, hint, error, children }) {
  const generated = useId(),
    id = children.props.id ?? generated;
  return (
    <div className="grid min-w-0 gap-label text-meta">
      <label className="font-medium" htmlFor={id}>
        {label}
      </label>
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
      {hint && (
        <p id={id + "-hint"} className="text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={id + "-error"} role="alert" className="text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
