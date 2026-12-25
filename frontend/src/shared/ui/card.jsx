import { cn } from "../lib/utils.js";
export const surface = "rounded-card border border-border bg-card text-card-foreground";
export const filterStyle = `${surface} mt-panel mb-grid p-panel flex gap-filters flex-wrap items-end [&>label]:m-0 [&>label]:flex-1 [&>label]:min-w-[min(100%,150px)] [&>[data-slot=field]]:mb-0 [&>[data-slot=field]]:max-w-none [&_button]:m-0`;

export function Card({ as: Component = "div", className, ...props }) {
  return (
    <Component
      data-slot="card"
      className={cn(surface, "p-panel", className)}
      {...props}
    />
  );
}
