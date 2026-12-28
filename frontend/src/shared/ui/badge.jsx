import { cva } from "class-variance-authority";
import { Check, Clock3, RefreshCw, Tag, X } from "lucide-react";
import { cn } from "../lib/utils.js";
import { enumLabel } from "../lib/formatters.js";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-badge border px-2 py-0.5 text-legend font-medium whitespace-nowrap [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "border-divider bg-soft text-ink-soft",
        success: "border-success/20 bg-success-soft text-success",
        warning: "border-warning/25 bg-warning-soft text-warning",
        danger: "border-danger/20 bg-danger-soft text-danger",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export const statusBadgeMap = {
  VALID: { tone: "success", icon: Check, label: "Valid" },
  PAID: { tone: "success", icon: Check, label: "Paid" },
  ACCEPTED: { tone: "success", icon: Check, label: "Payment accepted" },
  ACTIVE: { tone: "success", icon: Tag, label: "Active" },
  EXPIRED: { tone: "warning", icon: Clock3, label: "Expired" },
  PENDING: { tone: "warning", icon: Clock3, label: "Pending" },
  RESERVED: { tone: "warning", icon: Clock3, label: "Reserved" },
  LOCKED: { tone: "warning", icon: Clock3, label: "Held" },
  FOR_SALE: { tone: "warning", icon: Tag, label: "For sale" },
  CANCELLED: { tone: "danger", icon: X, label: "Cancelled" },
  DECLINED: { tone: "danger", icon: X, label: "Payment declined" },
  USED: { tone: "neutral", icon: Check, label: "Used" },
  SOLD: { tone: "neutral", icon: Check, label: "Sold" },
  WITHDRAWN: { tone: "neutral", icon: X, label: "Withdrawn" },
  REFUNDED: { tone: "neutral", icon: RefreshCw, label: "Refunded" },
  NOT_ATTEMPTED: { tone: "neutral", icon: Clock3, label: "Not attempted" },
};

export function Badge({ tone = "neutral", className, ...props }) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ tone }), className)}
      {...props}
    />
  );
}

export function StatusBadge({ status, label, className }) {
  const entry = statusBadgeMap[status];
  const Icon = entry?.icon;
  return (
    <Badge tone={entry?.tone ?? "neutral"} className={className}>
      {Icon && <Icon aria-hidden="true" />}
      {label ?? entry?.label ?? enumLabel(status)}
    </Badge>
  );
}
