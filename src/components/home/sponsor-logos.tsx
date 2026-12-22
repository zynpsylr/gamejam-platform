type PublicSponsor = { id: string; name: string; tier: string | null; websiteUrl: string | null; logoKey: string | null };

/** Sponsor logoları (veya logo yoksa adı). Bağlantılar yeni sekmede, referrer gönderilmeden açılır. */
export function SponsorLogos({ sponsors }: { sponsors: PublicSponsor[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {sponsors.map((s) => {
        const inner = (
          <>
            {s.logoKey ? (
              // eslint-disable-next-line @next/next/no-img-element -- yeniden kodlanmış, kendi sunucumuzdaki WebP
              <img src={`/media/sponsors/${s.id}/${s.logoKey}`} alt={s.name} className="h-16 w-full object-contain" loading="lazy" />
            ) : <span className="font-display text-xl">{s.name}</span>}
            {s.tier ? <span className="text-xs text-muted-foreground">{s.tier}</span> : null}
          </>
        );
        return (
          <li key={s.id} className="flex min-h-28 flex-col items-center justify-center gap-2 border-2 bg-card p-4 text-center">
            {s.websiteUrl ? <a href={s.websiteUrl} target="_blank" rel="noopener noreferrer" className="flex w-full flex-col items-center gap-2" aria-label={`${s.name} (yeni sekmede açılır)`}>{inner}</a> : inner}
          </li>
        );
      })}
    </ul>
  );
}
