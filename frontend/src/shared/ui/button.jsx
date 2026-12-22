import { forwardRef } from "react";
import { LoaderCircle } from "lucide-react";
import { cva } from "class-variance-authority";
import { cn } from "../lib/utils.js";

export const buttonVariants = cva(
  "relative inline-flex motion-safe:transition-[color,background-color,border-color,opacity,scale] motion-safe:duration-150 motion-safe:not-disabled:active:scale-95 items-center justify-center gap-2 rounded-control font-semibold text-control cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress [&_svg]:size-4 shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground not-disabled:hover:opacity-85",
        outline:
          "border border-input bg-transparent text-foreground not-disabled:hover:bg-accent not-disabled:hover:text-accent-foreground",
        ghost:
          "text-foreground not-disabled:hover:bg-accent not-disabled:hover:text-accent-foreground",
        destructive:
          "bg-destructive text-destructive-foreground not-disabled:hover:opacity-85",
        inverse: "bg-canvas text-ink not-disabled:hover:bg-soft",
      },
      size: {
        default: "min-h-(--fp-control-height) px-4",
        sm: "min-h-(--fp-control-height) px-3 text-meta",
        icon: "size-(--fp-control-height)",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

// Existing link call sites use the same variants as native buttons.
export function buttonStyle(secondary = false, placement) {
  return cn(
    buttonVariants({ variant: secondary ? "outline" : "primary" }),
    placement === "card" ? "flex w-full mt-panel" : "my-1 mr-1",
  );
}
export const Button = forwardRef(function Button(
  {
    variant,
    secondary,
    zone,
    busy,
    loading = busy,
    loadingLabel,
    disabled,
    unstyled,
    size,
    className,
    children,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      data-slot="button"
      aria-busy={loading || undefined}
      aria-label={loading ? loadingLabel : undefined}
      disabled={loading || disabled}
      className={cn(
        !unstyled &&
          buttonVariants({
            variant: variant ?? (secondary ? "outline" : "primary"),
            size,
          }),
        zone && "flex w-full justify-start text-left my-1",
        className,
      )}
      {...props}
    >
      {loading ? (
        <>
          <span className="opacity-0 inline-flex items-center gap-2">{children}</span>
          <LoaderCircle
            aria-hidden="true"
            className="absolute inset-0 m-auto motion-safe:animate-spin"
          />
        </>
      ) : (
        children
      )}
    </button>
  );
});
