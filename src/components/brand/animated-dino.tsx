import { cn } from "@/utils/cn";

/**
 * Platformun tek maskotu: beyaz piksel dinozor (public/images/dino-sheet.webp, dört kare).
 * Sitede dinozor görünen her yer bu bileşeni kullanır; boyut genişlikle verilir, oran sabittir.
 * Çizim sola bakar; `facing="right"` aynalar. Dekoratiftir ve hareket azaltma tercihine uyar.
 */
export function AnimatedDino({ className, facing = "left" }: { className?: string; facing?: "left" | "right" }) {
  return <span aria-hidden data-dino className={cn("animated-dino", facing === "right" && "-scale-x-100", className)} />;
}
