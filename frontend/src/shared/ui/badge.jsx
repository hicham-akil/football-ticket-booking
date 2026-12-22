import { cn } from "../lib/utils.js";
const tones = {
  neutral: "bg-muted text-ink-soft",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};
export function Badge({ tone = "neutral", className, ...props }) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-badge px-2 py-1 text-legend font-medium",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
