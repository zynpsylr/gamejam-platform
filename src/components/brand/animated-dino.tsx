import { cn } from "@/utils/cn";

/** Original four-frame mascot; animation stays decorative and respects reduced motion. */
export function AnimatedDino({ className }: { className?: string }) {
  return <span aria-hidden className={cn("animated-dino", className)} />;
}
