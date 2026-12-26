import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Container } from "@/components/layout/container";
import { LoadingState } from "@/components/shared/states";
import { ExternalGame } from "@/components/game/external-game";
import { GameFrame } from "@/components/game/game-frame";
import { GameVotePanel } from "@/components/game/vote-panel";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getPublicGame } from "@/modules/games/queries";
import { embedVideoUrl } from "@/modules/games/schemas";

export const metadata: Metadata = { title: "Oyun" };

export default function GamePage({ params }: PageProps<"/games/[id]">) {
  return (
    <Suspense fallback={<LoadingState label="Oyun yükleniyor…" />}>
      <GameContent params={params} />
    </Suspense>
  );
}

async function GameContent({ params }: Pick<PageProps<"/games/[id]">, "params">) {
  await connection();
  const id = uuidParamOr404((await params).id);
  const game = await or404(getPublicGame(id));
  const video = embedVideoUrl(game.videoUrl);
  return (
    <article className="py-10">
      <Container>
        <p className="mb-2 text-sm"><Link href="/games" className="underline">Oyunlar</Link> · <Link href={"/events/" + game.event.slug} className="underline">{game.event.name}</Link></p>
        <h1 className="font-display text-4xl font-semibold sm:text-5xl">{game.title}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{[game.team.name, game.genre, game.engine].filter(Boolean).join(" · ")}</p>
        {game.summary ? <p className="mt-3 max-w-2xl text-lg">{game.summary}</p> : null}

        <div className="mt-8">
          {game.playUrl ? (
            <>
              <GameFrame src={game.playUrl} sandbox={game.sandbox} title={game.title} />
              <p className="mt-2 text-xs text-muted-foreground">Oyun, siteden yalıtılmış ayrı bir ortamda çalışır; hesabınıza veya site verilerine erişemez.</p>
            </>
          ) : game.externalUrl ? <ExternalGame url={game.externalUrl} title={game.title} coverUrl={game.coverKey ? `/media/games/${game.id}/${game.coverKey}` : null} /> : null}
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_18rem]">
          <div>
            {game.description ? <section aria-labelledby="hakkinda" className="mb-8"><h2 id="hakkinda" className="mb-2 text-xl font-semibold">Oyun hakkında</h2><p className="whitespace-pre-line">{game.description}</p></section> : null}
            {game.controls ? <section aria-labelledby="kontroller" className="mb-8"><h2 id="kontroller" className="mb-2 text-xl font-semibold">Kontroller</h2><p className="whitespace-pre-line">{game.controls}</p></section> : null}
            {game.screenshots.length ? (
              <section aria-labelledby="ekran" className="mb-8">
                <h2 id="ekran" className="mb-3 text-xl font-semibold">Ekran görüntüleri</h2>
                <ul className="grid gap-4 sm:grid-cols-2">
                  {game.screenshots.map((s) => (
                    <li key={s.id}>
                      <figure>
                        {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
                        <img src={`/media/games/${game.id}/${s.storageKey}`} alt={s.caption ?? game.title + " ekran görüntüsü"} className="aspect-video w-full border-2 border-foreground object-cover" loading="lazy" />
                        {s.caption ? <figcaption className="mt-1 text-sm text-muted-foreground">{s.caption}</figcaption> : null}
                      </figure>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {video ? (
              <section aria-labelledby="video" className="mb-8">
                <h2 id="video" className="mb-3 text-xl font-semibold">Tanıtım videosu</h2>
                <iframe src={video} title={game.title + " tanıtım videosu"} className="aspect-video w-full border-2 border-foreground" sandbox="allow-scripts allow-same-origin allow-presentation" allow="fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" loading="lazy" />
              </section>
            ) : null}
          </div>
          <aside className="grid content-start gap-6 text-sm">
            <Suspense fallback={null}><GameVotePanel gameId={game.id} /></Suspense>
            <section aria-labelledby="ekip"><h2 id="ekip" className="mb-2 font-semibold">Ekip</h2>
              {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
              {game.team.logoUrl ? <img src={game.team.logoUrl} alt={game.team.name + " logosu"} className="mb-3 size-20 border bg-card object-contain" loading="lazy" /> : null}
              <ul className="grid gap-1">{game.team.members.map((m, i) => <li key={i}>{m.user.name}{m.gameRole ? <span className="block text-xs text-muted-foreground">{m.gameRole}</span> : null}</li>)}</ul></section>
            {game.technologies.length ? <section aria-labelledby="tek"><h2 id="tek" className="mb-2 font-semibold">Teknolojiler</h2><p>{game.technologies.join(", ")}</p></section> : null}
            <section aria-labelledby="baglantilar" className="grid gap-1">
              <h2 id="baglantilar" className="mb-1 font-semibold">Bağlantılar</h2>
              {game.githubUrl ? <a href={game.githubUrl} target="_blank" rel="noopener noreferrer" className="underline">GitHub deposu</a> : null}
              {game.downloadUrl ? <a href={game.downloadUrl} target="_blank" rel="noopener noreferrer" className="underline">Masaüstü sürümünü indir (harici sayfa)</a> : null}
              {game.playUrl ? <a href={game.playUrl} target="_blank" rel="noopener noreferrer" className="underline">Tam sayfada oyna</a> : null}
              {game.externalUrl ? <a href={game.externalUrl} target="_blank" rel="noopener noreferrer" className="underline">Oyun sayfası (harici)</a> : null}
              {!game.githubUrl && !game.downloadUrl && !game.externalUrl ? <span className="text-muted-foreground">Ek bağlantı yok.</span> : null}
            </section>
          </aside>
        </div>
      </Container>
    </article>
  );
}
