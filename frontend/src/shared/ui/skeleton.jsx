import { cn } from "../lib/utils.js";
export function Skeleton({ className, ...props }) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("motion-safe:animate-pulse rounded-control bg-accent", className)}
      {...props}
    />
  );
}
