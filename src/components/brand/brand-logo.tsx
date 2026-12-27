import Link from "next/link";
import { SITE_NAME } from "@/config/site";
import { cn } from "@/utils/cn";

type BrandLogoProps = {
  href?: string;
  /** full: maskot + site adı + BAUNTEK alanı · compact: maskot + site adı · mark: yalnızca maskot */
  variant?: "full" | "compact" | "mark";
  className?: string;
};

/**
 * Platform markası. Site adı piksel fontla (yalnızca marka/özel başlıklarda kullanılan font),
 * BAUNTEK alanı ise resmi logo dosyası sağlanana kadar metin olarak gösterilir.
 */
export function BrandLogo({ href = "/", variant = "full", className }: BrandLogoProps) {
  return (
    <Link href={href} className={cn("group flex items-center gap-2.5 rounded-sm", className)} aria-label={`${SITE_NAME} ana sayfa`}>
      <span className="brand-mascot-mark shrink-0 transition-transform group-hover:-translate-y-px motion-reduce:transform-none" aria-hidden>
        <span className="brand-mascot-sprite" />
      </span>
      {variant !== "mark" ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-base font-semibold whitespace-nowrap min-[360px]:text-lg min-[360px]:tracking-wide md:max-lg:text-base md:max-lg:tracking-normal text-foreground">{SITE_NAME}</span>
          <span className="mt-1 text-[11px] font-medium text-muted-foreground">Oyun Geliştirme Kampı</span>
        </span>
      ) : null}
      {variant === "full" ? (
        <>
          <span aria-hidden className="mx-1 hidden h-7 w-px bg-border lg:block" />
          <span className="hidden flex-col leading-none lg:flex">
            <span className="text-sm font-bold tracking-[0.08em] text-foreground">BAUNTEK</span>
            <span className="mt-1 text-[11px] text-muted-foreground">Balıkesir Teknokent</span>
          </span>
        </>
      ) : null}
    </Link>
  );
}
