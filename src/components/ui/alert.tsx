import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

const alertVariants = cva("rounded-md border px-4 py-3 text-sm [&_svg]:size-4", {
  variants: {
    tone: {
      info: "border-primary/30 bg-primary/8 text-foreground",
      success: "border-success/30 bg-success/10 text-foreground",
      warning: "border-warning/40 bg-warning/10 text-foreground",
      danger: "border-destructive/40 bg-destructive/10 text-foreground",
    },
  },
  defaultVariants: { tone: "info" },
});

function Alert({ className, tone, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div role={tone === "danger" ? "alert" : "status"} className={cn(alertVariants({ tone }), className)} {...props} />;
}

export { Alert };
