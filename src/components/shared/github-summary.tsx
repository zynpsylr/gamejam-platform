import { fetchGithubSummary } from "@/lib/github";
import { formatDate, formatNumber } from "@/utils/format";

/** Organizatör için GitHub profil özeti. API'ye erişilemezse yalnızca bilgi notu gösterilir. */
export async function GithubSummaryCard({ url }: { url: string | null }) {
  if (!url) return null;
  const summary = await fetchGithubSummary(url);
  return (
    <section className="mb-8 border p-5" aria-labelledby="github-ozet">
      <h2 id="github-ozet" className="font-semibold">GitHub profili</h2>
      {!summary ? (
        <p className="mt-3 text-sm text-muted-foreground">GitHub bilgisi şu anda alınamadı. Profil adresini doğrudan inceleyebilirsiniz; değerlendirme bundan etkilenmez.</p>
      ) : (
        <>
          <p className="mt-3 text-sm">
            <a className="text-link underline" href={"https://github.com/" + summary.login} target="_blank" rel="noreferrer noopener">@{summary.login}</a> · {formatNumber(summary.publicRepos)} herkese açık depo · {formatNumber(summary.followers)} takipçi · {formatDate(summary.createdAt)} tarihinden beri
          </p>
          {summary.recentRepos.length ? (
            <ul className="mt-3 grid gap-1 text-sm text-muted-foreground">
              {summary.recentRepos.map((r) => <li key={r.name}>{r.name}{r.language ? " · " + r.language : ""} · {r.stars} yıldız · son güncelleme {formatDate(r.pushedAt)}</li>)}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
}
