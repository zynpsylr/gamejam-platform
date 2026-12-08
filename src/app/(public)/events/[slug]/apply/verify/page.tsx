import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ApplicationVerifyForm } from "@/components/forms/application-access-form";
import { LoadingState } from "@/components/shared/states";
import { Container } from "@/components/layout/container";
import { publicApplicationEvent } from "@/modules/applications/access";
import { or404 } from "@/lib/route";

export const metadata = { title: "E-posta doğrulama", robots: { index: false, follow: false } };
export default function VerifyPage({ params, searchParams }: PageProps<"/events/[slug]/apply/verify">) {
  return <Suspense fallback={<LoadingState />}><VerifyContent params={params} searchParams={searchParams} /></Suspense>;
}
async function VerifyContent({ params, searchParams }: Pick<PageProps<"/events/[slug]/apply/verify">, "params" | "searchParams">) {
  await connection();
  const { slug } = await params; const search = await searchParams;
  const event = await or404(publicApplicationEvent(slug));
  const token = typeof search.token === "string" ? search.token : "";
  return <Container className="py-16"><div className="application-panel mx-auto max-w-xl"><p className="mb-3 text-sm text-link">{event.name}</p><h1 className="mb-6 font-display text-3xl">E-posta adresini doğrula</h1>{/^[a-zA-Z0-9_-]{43}$/.test(token) ? <ApplicationVerifyForm slug={slug} token={token} /> : <p>Bağlantı geçersiz. Yeni bir doğrulama bağlantısı iste.</p>}<Link href={"/events/" + slug + "/apply"} className="mt-6 block text-sm text-link underline">Başvuru ve takip alanına dön</Link></div></Container>;
}
