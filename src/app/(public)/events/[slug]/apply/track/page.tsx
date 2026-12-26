import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { OpenTrackingLink, TrackingLinkForm } from "@/components/forms/application-tracking-forms";
import { LoadingState } from "@/components/shared/states";
import { Container } from "@/components/layout/container";
import { publicApplicationEvent } from "@/modules/applications/access";
import { or404 } from "@/lib/route";

export const metadata = { title: "Başvuru takibi", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export default function TrackPage({ params, searchParams }: PageProps<"/events/[slug]/apply/track">) {
  return <Suspense fallback={<LoadingState />}><TrackContent params={params} searchParams={searchParams} /></Suspense>;
}
async function TrackContent({ params, searchParams }: Pick<PageProps<"/events/[slug]/apply/track">, "params" | "searchParams">) {
  await connection();
  const { slug } = await params; const search = await searchParams;
  const event = await or404(publicApplicationEvent(slug));
  const token = typeof search.token === "string" ? search.token : "";
  return <Container className="py-16"><div className="application-panel mx-auto max-w-xl"><p className="mb-3 text-sm text-link">{event.name}</p><h1 className="mb-6 font-display text-3xl">Başvuru takibi</h1>{token
    ? <><OpenTrackingLink slug={slug} token={token} /><Link href={"/events/" + slug + "/apply/track"} className="mt-6 block text-sm text-link underline">Yeni takip bağlantısı iste</Link></>
    : <><p className="mb-6 leading-relaxed text-muted-foreground">E-postanı yaz, başvurunu açan bağlantıyı gönderelim.</p><TrackingLinkForm slug={slug} domains={event.applicationSettings?.allowedEmailDomains ?? []} /><Link href={"/events/" + slug + "/apply"} className="mt-6 block text-sm text-link underline">Başvuru formuna dön</Link></>}</div></Container>;
}
