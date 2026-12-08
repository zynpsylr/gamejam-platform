import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

const cardVariants = cva("rounded-lg border bg-surface text-surface-foreground", {
  variants: {
    variant: {
      default: "",
      /** Herkese açık site: köşesiz, sert piksel gölgeli çerçeve. */
      pixel: "rounded-none border-2 border-secondary shadow-pixel",
    },
  },
  defaultVariants: { variant: "default" },
});

function Card({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof cardVariants>) {
  return <div data-slot="card" className={cn(cardVariants({ variant }), className)} {...props} />;
}

export { Card, cardVariants };
