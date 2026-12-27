import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Container } from "@/components/layout/container";
import { LoadingState } from "@/components/shared/states";
import { Alert } from "@/components/ui/alert";
import { verifyLookupSchema } from "@/modules/certificates/schemas";
import { verifyCertificate } from "@/modules/certificates/queries";
import { SITE_NAME } from "@/config/site";
import { formatDate, formatDateTime } from "@/utils/format";

export const metadata = { title: "Belge doğrulama", robots: { index: false } };

export default function VerifyCodePage({ params }: PageProps<"/verify/[code]">) {
  return <Suspense fallback={<LoadingState label="Belge doğrulanıyor…" />}><VerifyResult params={params} /></Suspense>;
}

async function VerifyResult({ params }: Pick<PageProps<"/verify/[code]">, "params">) {
  await connection();
  const parsed = verifyLookupSchema.safeParse({ code: decodeURIComponent((await params).code) });
  const cert = parsed.success ? await verifyCertificate(parsed.data.code) : null;
  return (
    <section aria-labelledby="sonuc" className="py-16">
      <Container className="max-w-2xl">
        <h1 id="sonuc" className="font-display text-4xl font-semibold">Belge doğrulama</h1>
        {!cert ? (
          <Alert tone="danger" className="mt-6">Bu numara veya kodla kayıtlı bir belge bulunamadı. Numarayı kontrol edin.</Alert>
        ) : (
          <div className="mt-6 grid gap-4">
            {cert.status === "VALID" ? <Alert tone="success">Bu belge geçerlidir ve Balıkesir Üniversitesi {SITE_NAME} platformu tarafından verilmiştir.</Alert> : <Alert tone="danger">Bu belge {formatDateTime(cert.revokedAt)} tarihinde iptal edilmiştir.{cert.revokedReason ? ` Gerekçe: ${cert.revokedReason}` : ""}</Alert>}
            <dl className="grid gap-2 border-2 border-foreground bg-card p-5 text-sm sm:grid-cols-[10rem_1fr]">
              <dt className="text-muted-foreground">Belge no</dt><dd className="font-mono">{cert.number}</dd>
              <dt className="text-muted-foreground">Ad soyad</dt><dd className="font-semibold">{cert.recipientName}</dd>
              <dt className="text-muted-foreground">Belge</dt><dd>{cert.title}{cert.detail ? " · " + cert.detail : ""}</dd>
              <dt className="text-muted-foreground">Etkinlik</dt><dd><Link href={"/events/" + cert.event.slug} className="underline">{cert.event.name}</Link></dd>
              <dt className="text-muted-foreground">Veriliş tarihi</dt><dd>{formatDate(cert.issuedAt)}</dd>
              <dt className="text-muted-foreground">İçerik özeti</dt><dd className="font-mono text-xs break-all">{cert.contentHash}</dd>
            </dl>
          </div>
        )}
        <Link href="/verify" className="mt-6 inline-block text-sm underline">Başka bir belge doğrula</Link>
      </Container>
    </section>
  );
}
