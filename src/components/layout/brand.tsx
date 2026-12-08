import Link from "next/link";

/** Kamp logosu: 3x3 piksel ızgarası + yazı. */
export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-display font-semibold">
      <span aria-hidden className="grid size-7 grid-cols-3 gap-[2px] rounded-[5px] bg-foreground p-[3px]">
        {[1, 0, 1, 0, 1, 0, 1, 1, 1].map((on, i) => (
          <span key={i} className={on ? (i === 4 ? "bg-accent" : "bg-background") : "bg-transparent"} />
        ))}
      </span>
      {compact ? <span className="sr-only">Oyun Geliştirme Kampı</span> : <span className="leading-tight">Oyun Geliştirme Kampı</span>}
    </Link>
  );
}
