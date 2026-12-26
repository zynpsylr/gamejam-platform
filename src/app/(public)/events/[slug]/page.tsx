import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/layout/container";
import { LoadingState } from "@/components/shared/states";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { EventFaqSection } from "@/components/event/event-faq-section";
import { EventOverview } from "@/components/event/event-overview";
import { HomeMotion } from "@/components/home/home-motion";
import { getPublicEvent, getPublicEventArchive, getPublicEventProgram } from "@/modules/events/queries";
import { showsCompetitionContent } from "@/modules/events/public";
import { getPublicCompetition } from "@/modules/competition/queries";
import { getPublicEventGames } from "@/modules/games/queries";
import { getPublicResults } from "@/modules/jury/queries";
import { getPublicAnnouncements } from "@/modules/announcements/queries";
import { getEventGalleryPreview } from "@/modules/media/queries";
import { getPublicSponsors } from "@/modules/sponsors/queries";
import { SponsorLogos } from "@/components/home/sponsor-logos";
import { MediaCard } from "@/components/media/media-card";
import { formatDateTime } from "@/utils/format";
import { GameCard } from "@/components/game/game-card";
import { EventProgram } from "@/components/event/event-program";
import { or404 } from "@/lib/route";

export const metadata = { title: "Etkinlik" };

export default function EventDetailPage({ params }: PageProps<"/events/[slug]">) {
  return (
    <Suspense fallback={<LoadingState label="Etkinlik yükleniyor…" />}>
      <EventDetail params={params} />
    </Suspense>
  );
}

async function EventDetail({ params }: Pick<PageProps<"/events/[slug]">, "params">) {
  await connection();
  const { slug } = await params;
  const event = await or404(getPublicEvent(slug));
  const archived = event.publishStatus === "ARCHIVED";
  const [program, competition, games, results, announcements, media, sponsors, archive] = await Promise.all([getPublicEventProgram(event.id), getPublicCompetition(event.id), getPublicEventGames(event.id), getPublicResults(event.id), getPublicAnnouncements(event.id), getEventGalleryPreview(event.id), getPublicSponsors(event.id), getPublicEventArchive(event.id)]);
  // Başlamamış yarışmanın takımı, oyunu ve fotoğrafı olmaz: bu bölümler Game Jam aşamasından itibaren çizilir.
  const competitionContent = showsCompetitionContent(event.phase);
  const contact = event.settings?.contactEmail || event.settings?.contactPhone ? event.settings : null;
  return (
    <HomeMotion>
      <Container className="py-4">
        <Link href="/events" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-link"><ArrowLeft size={16} />Tüm etkinlikler</Link>
        {archived ? <p className="mt-2 text-sm text-muted-foreground">Bu etkinlik tamamlandı ve arşivlendi. Bilgiler etkinlik dönemindeki haliyle korunur.</p> : null}
      </Container>
      {archived && archive ? (
        <EventThemeScope theme={event.theme}>
          <section aria-labelledby="arsiv-ozeti" className="py-6">
            <Container>
              <h2 id="arsiv-ozeti" className="sr-only">Etkinlik özeti</h2>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {([["Katılımcı", archive.stats.participants], ["Eğitim", archive.stats.trainings], ["Eğitim saati", archive.stats.trainingHours.toLocaleString("tr-TR")], ["Takım", archive.stats.teams], ["Teslim edilen oyun", archive.stats.submitted], ["Fotoğraf ve video", archive.stats.photos]] as const).map(([label, value]) => (
                  <div key={label} className="border-2 bg-card p-3 text-center"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-display text-2xl">{value}</dd></div>
                ))}
              </dl>
            </Container>
          </section>
        </EventThemeScope>
      ) : null}
      <EventOverview event={event} now={new Date()} />
      <EventThemeScope theme={event.theme} as="div">
        {announcements.length ? (
          <section id="duyurular" aria-labelledby="duyurular-baslik" className="py-12">
            <Container>
              <h2 id="duyurular-baslik" className="mb-6 font-display text-3xl font-semibold">Duyurular</h2>
              <ul className="grid gap-4 md:grid-cols-2">
                {announcements.map((a) => (
                  <li key={a.id} className="border-2 border-foreground bg-card p-5">
                    <p className="font-semibold">{a.pinned ? "📌 " : ""}{a.title}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(a.publishedAt)}</p>
                    <p className="mt-2 whitespace-pre-line text-sm">{a.body}</p>
                  </li>
                ))}
              </ul>
            </Container>
          </section>
        ) : null}
        <EventProgram program={program} competition={competition} />
        {results && (results.awards.length || results.favorite) ? (
          <section id="sonuclar" aria-labelledby="sonuclar-baslik" className="py-12">
            <Container>
              <h2 id="sonuclar-baslik" className="mb-6 font-display text-3xl font-semibold">Sonuçlar ve ödüller</h2>
              <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {results.awards.map((a) => (
                  <li key={a.id} className="border-2 border-secondary bg-card p-5 shadow-pixel-sm">
                    <p className="font-display text-sm text-lamp-text">{a.name}</p>
                    {a.game ? (a.game.isPublic ? <Link href={"/games/" + a.game.id} className="mt-1 block font-display text-2xl underline">{a.game.title}</Link> : <p className="mt-1 font-display text-2xl">{a.game.title}</p>) : null}
                    <p className="text-sm text-muted-foreground">{a.game?.team.name}</p>
                    {a.description ? <p className="mt-2 text-sm">{a.description}</p> : null}
                  </li>
                ))}
                {results.favorite ? (
                  <li className="border-2 border-dashed border-secondary bg-card p-5">
                    <p className="font-display text-sm text-lamp-text">Halkın favorisi</p>
                    <Link href={"/games/" + results.favorite.id} className="mt-1 block font-display text-2xl underline">{results.favorite.title}</Link>
                    <p className="text-sm text-muted-foreground">{results.favorite.team.name} · {results.favorite.votes} oy</p>
                  </li>
                ) : null}
              </ol>
            </Container>
          </section>
        ) : null}
        {competitionContent && games.length ? (
          <section aria-labelledby="etkinlik-oyunlari" className="py-12">
            <Container>
              <h2 id="etkinlik-oyunlari" className="mb-6 font-display text-3xl font-semibold">Oyunlar</h2>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{games.map((g) => <GameCard key={g.id} game={g} />)}</ul>
            </Container>
          </section>
        ) : null}
        {competitionContent && media.length ? (
          <section aria-labelledby="etkinlik-galeri" className="py-12">
            <Container>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><h2 id="etkinlik-galeri" className="font-display text-3xl font-semibold">Galeri</h2><Link href={"/gallery?event=" + event.slug} className="text-sm underline">Tüm fotoğraf ve videolar</Link></div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{media.map((m) => <MediaCard key={m.id} item={m} />)}</ul>
            </Container>
          </section>
        ) : null}
        {competitionContent && archive && archive.teams.length ? (
          <section aria-labelledby="etkinlik-takimlari" className="py-12">
            <Container>
              <h2 id="etkinlik-takimlari" className="mb-6 font-display text-3xl font-semibold">Takımlar</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {archive.teams.map((t) => (
                  <li key={t.id} className="border-2 bg-card p-4">
                    <p className="font-display text-xl">{t.number}. {t.name}</p>
                    <p className="text-sm text-muted-foreground">{t.members} üye</p>
                    {t.game ? <Link href={"/games/" + t.game.id} className="mt-1 inline-block text-sm underline">{t.game.title}</Link> : null}
                  </li>
                ))}
              </ul>
            </Container>
          </section>
        ) : null}
        {archive && archive.jury.length ? (
          <section aria-labelledby="etkinlik-jurisi" className="py-12">
            <Container>
              <h2 id="etkinlik-jurisi" className="mb-6 font-display text-3xl font-semibold">Jüri</h2>
              <ul className="flex flex-wrap gap-3">{archive.jury.map((j) => <li key={j.id} className="border-2 bg-card px-4 py-2 font-semibold">{j.name}</li>)}</ul>
            </Container>
          </section>
        ) : null}
        {sponsors.length ? (
          <section aria-labelledby="etkinlik-sponsorlari" className="py-12">
            <Container><h2 id="etkinlik-sponsorlari" className="mb-6 font-display text-3xl font-semibold">Sponsorlar ve destekçiler</h2><SponsorLogos sponsors={sponsors} /></Container>
          </section>
        ) : null}
      </EventThemeScope>
      <EventFaqSection theme={event.theme} faqs={event.faqs} contact={contact} />
    </HomeMotion>
  );
}
