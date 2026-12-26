import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { requireActor } from "@/lib/authorization";
import { getMyCertificates } from "@/modules/certificates/queries";
import { formatDate } from "@/utils/format";

export const metadata: Metadata = { title: "Belgelerim" };

export default async function MyCertificatesPage() {
  const certs = await getMyCertificates(await requireActor());
  return (
    <>
      <PageHeader title="Belgelerim" description="Etkinliklerden aldığın sertifikalar. Her belgede doğrulama kodu ve QR bulunur." />
      <ul className="grid gap-3 md:grid-cols-2">
        {certs.map((c) => (
          <li key={c.id} className="border bg-card p-4 text-sm">
            <p className="font-semibold">{c.title}{c.detail ? " · " + c.detail : ""}</p>
            <p className="text-muted-foreground">{c.event.name} · {formatDate(c.issuedAt)}</p>
            <p className="mt-1 font-mono text-xs">{c.number}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {c.status === "VALID" ? <Badge tone="success">Geçerli</Badge> : <Badge tone="danger">İptal edildi</Badge>}
              <a href={`/certificates/${c.id}/pdf`} className="underline">PDF indir</a>
              <Link href={"/verify/" + c.verifyCode} className="underline">Doğrulama sayfası</Link>
            </div>
            {c.status === "REVOKED" && c.revokedReason ? <p className="mt-1 text-xs text-muted-foreground">Gerekçe: {c.revokedReason}</p> : null}
          </li>
        ))}
      </ul>
      {!certs.length ? <p className="text-sm text-muted-foreground">Henüz belgen yok.</p> : null}
    </>
  );
}
