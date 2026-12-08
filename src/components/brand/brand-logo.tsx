import Link from "next/link";
import { Mascot } from "@/components/brand/mascot";
import { cn } from "@/utils/cn";

type BrandLogoProps = {
  href?: string;
  /** full: maskot + Game Jam yazısı + BAUNTEK alanı · compact: maskot + yazı · mark: yalnızca maskot */
  variant?: "full" | "compact" | "mark";
  className?: string;
};

/**
 * Platform markası. Game Jam yazısı piksel fontla (yalnızca marka/özel başlıklarda kullanılan font),
 * BAUNTEK alanı ise resmi logo dosyası sağlanana kadar metin olarak gösterilir.
 */
export function BrandLogo({ href = "/", variant = "full", className }: BrandLogoProps) {
  return (
    <Link href={href} className={cn("group flex items-center gap-2.5 rounded-sm", className)} aria-label="Game Jam · Oyun Geliştirme Kampı ana sayfa">
      <span className="grid size-9 place-items-center bg-secondary text-mascot shadow-pixel-sm transition-transform group-hover:-translate-y-px motion-reduce:transform-none">
        <Mascot scale={2} />
      </span>
      {variant !== "mark" ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-semibold tracking-wide text-foreground">GAME JAM</span>
          <span className="mt-1 text-[11px] font-medium text-muted-foreground">Oyun Geliştirme Kampı</span>
        </span>
      ) : null}
      {variant === "full" ? (
        <>
          <span aria-hidden className="mx-1 hidden h-7 w-px bg-border sm:block" />
          <span className="hidden flex-col leading-none sm:flex">
            <span className="text-sm font-bold tracking-[0.08em] text-foreground">BAUNTEK</span>
            <span className="mt-1 text-[11px] text-muted-foreground">Balıkesir Teknokent</span>
          </span>
        </>
      ) : null}
    </Link>
  );
}
