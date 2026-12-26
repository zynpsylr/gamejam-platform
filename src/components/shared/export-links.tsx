/** Aynı tabloyu Excel ve CSV olarak indirme bağlantıları. `query` sayfadaki filtreyi taşır (ör. "from=2025"). */
export function ExportLinks({ href, query = "" }: { href: string; query?: string }) {
  return (
    <>
      <a href={href + "?format=xlsx" + (query && "&" + query)} className="text-sm underline">Excel indir</a>
      <a href={href + (query && "?" + query)} className="text-sm underline">CSV indir</a>
    </>
  );
}
