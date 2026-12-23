/** Aynı tabloyu Excel ve CSV olarak indirme bağlantıları. */
export function ExportLinks({ href }: { href: string }) {
  return (
    <>
      <a href={href + "?format=xlsx"} className="text-sm underline">Excel indir</a>
      <a href={href} className="text-sm underline">CSV indir</a>
    </>
  );
}
