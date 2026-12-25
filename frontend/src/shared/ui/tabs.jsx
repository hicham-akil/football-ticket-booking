import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cva } from "class-variance-authority";
import { cn } from "../lib/utils.js";

const tabsListVariants = cva("inline-flex flex-wrap items-center", {
  variants: {
    variant: {
      segmented: "gap-0.5 rounded-panel border border-divider bg-canvas p-1",
      pills: "gap-2",
    },
  },
  defaultVariants: { variant: "segmented" },
});

const tabsTriggerVariants = cva(
  "inline-flex items-center gap-1.5 min-h-(--fp-control-height) rounded-control px-3 text-meta font-medium cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        segmented:
          "text-ink-soft hover:bg-soft hover:text-ink data-[state=active]:bg-primary data-[state=active]:text-primary-foreground",
        pills:
          "border border-divider bg-canvas text-ink-soft hover:bg-soft hover:text-ink data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground",
      },
    },
    defaultVariants: { variant: "segmented" },
  },
);

export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;
export function TabsList({ variant = "segmented", className, ...props }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}
export function TabsTrigger({ variant = "segmented", className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(tabsTriggerVariants({ variant }), className)}
      {...props}
    />
  );
}
