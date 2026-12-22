import { cn } from "../lib/utils.js";
export const surface = "rounded-card border border-border bg-card text-card-foreground";
export const cardLabelStyle = "text-legend text-brand font-semibold tracking-[0.7px]";
export const cardStyle = `${surface} my-3 p-panel max-[701px]:p-[15px]`;
export const ticketStyle = `${cardStyle} [overflow-wrap:anywhere]`;
export const narrowCardStyle = `${surface} mx-auto my-[30px] max-w-[460px] p-[30px] [&_input]:min-h-touch [&_button]:min-h-touch`;
export const listingStyle = `${surface} my-3 p-panel flex flex-wrap items-center gap-grid [&_span]:flex-1 [&_strong]:text-brand`;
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
