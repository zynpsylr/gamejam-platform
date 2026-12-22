import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { VoteButton } from "@/components/forms/jury-forms";
import { getCurrentActor } from "@/lib/authorization";
import { getGameVoteState } from "@/modules/jury/queries";
import { formatDateTime } from "@/utils/format";

/** Oyun sayfasında ödüller ve halk oylaması. Oturum okuduğu için sayfada kendi Suspense sınırında çizilir. */
export async function GameVotePanel({ gameId }: { gameId: string }) {
  const actor = await getCurrentActor();
  const state = await getGameVoteState(actor, gameId);
  const { window } = state;
  if (!state.awards.length && !window.startsAt) return null;
  return (
    <section aria-labelledby="oylama" className="grid gap-3 border-2 border-foreground bg-card p-4 text-sm">
      <h2 id="oylama" className="font-semibold">Ödüller ve halk oylaması</h2>
      {state.awards.length ? <div className="flex flex-wrap gap-2">{state.awards.map((a) => <Badge key={a.id} tone="success">{a.name}</Badge>)}</div> : null}
      {state.votes !== null ? <p>Halk oyu: <strong className="tabular-nums">{state.votes}</strong></p> : null}
      {window.open ? (
        !state.loggedIn ? <p><Link href={"/login?next=/games/" + gameId} className="underline">Giriş yapın</Link> ve favori oyununuza oy verin. Oylama {formatDateTime(window.endsAt)} tarihinde kapanır.</p>
        : state.isOwnTeam ? <p className="text-muted-foreground">Kendi takımınızın oyununa oy veremezsiniz.</p>
        : state.myVote?.isThis ? <p><Badge tone="success">Oyunuz bu oyunda</Badge></p>
        : <div className="grid gap-2">{state.myVote ? <p className="text-muted-foreground">Şu anki oyunuz: {state.myVote.title}. Etkinlik başına tek oy; değiştirebilirsiniz.</p> : <p className="text-muted-foreground">Etkinlik başına tek oy verebilirsiniz. Oylama {formatDateTime(window.endsAt)} tarihinde kapanır.</p>}<VoteButton gameId={gameId} label={state.myVote ? "Oyumu bu oyuna taşı" : "Bu oyuna oy ver"} /></div>
      ) : window.ended ? <p className="text-muted-foreground">Halk oylaması sona erdi.</p> : window.startsAt ? <p className="text-muted-foreground">Halk oylaması {formatDateTime(window.startsAt)} tarihinde açılacak.</p> : null}
    </section>
  );
}
