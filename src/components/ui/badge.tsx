import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    tone: {
      neutral: "bg-muted text-muted-foreground ring-1 ring-inset ring-border",
      primary: "bg-primary/12 text-link ring-1 ring-inset ring-primary/30",
      level: "bg-tone/14 text-tone-text ring-1 ring-inset ring-tone/40",
      success: "bg-success/12 text-success ring-1 ring-inset ring-success/30",
      warning: "bg-warning/12 text-warning ring-1 ring-inset ring-warning/30",
      danger: "bg-error/12 text-error ring-1 ring-inset ring-error/30",
    },
  },
  defaultVariants: { tone: "neutral" },
});

function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge, badgeVariants };
