import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "../lib/utils.js";
export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;
export function TabsList({ className, ...props }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("inline-flex flex-wrap rounded-panel bg-muted p-1", className)}
      {...props}
    />
  );
}
export function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "min-h-(--fp-control-height) rounded-control px-3 text-control font-medium cursor-pointer data-[state=active]:bg-primary data-[state=active]:text-primary-foreground disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
