import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/utils/cn";

type PaginationProps = {
  page: number;
  pageCount: number;
  total: number;
  /** Mevcut arama parametreleri; sayfa değişirken korunur. */
  searchParams: Record<string, string | undefined>;
  basePath: string;
};

/** Sunucu tarafı sayfalama bağlantıları. */
export function Pagination({ page, pageCount, total, searchParams, basePath }: PaginationProps) {
  if (pageCount <= 1) return <p className="mt-3 text-xs text-muted-foreground">Toplam {total} kayıt</p>;

  const href = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) if (value) params.set(key, value);
    params.set("page", String(target));
    return `${basePath}?${params.toString()}`;
  };

  const linkClass = (disabled: boolean) => cn(buttonVariants({ variant: "outline", size: "sm" }), disabled && "pointer-events-none opacity-50");

  return (
    <nav aria-label="Sayfalama" className="mt-3 flex items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">
        Toplam {total} kayıt · Sayfa {page}/{pageCount}
      </p>
      <div className="flex gap-2">
        <Link href={href(page - 1)} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined} className={linkClass(page <= 1)}>
          <ChevronLeft /> Önceki
        </Link>
        <Link href={href(page + 1)} aria-disabled={page >= pageCount} tabIndex={page >= pageCount ? -1 : undefined} className={linkClass(page >= pageCount)}>
          Sonraki <ChevronRight />
        </Link>
      </div>
    </nav>
  );
}
