import "server-only";
import { db } from "@/lib/db";
import { type Actor, hasEventRole } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { renderCertificatePdf } from "./pdf";
import { eligibleRecipients } from "./service";

export async function getCertificatesAdmin(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const [event, templates, certificates] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true } }),
    db.certificateTemplate.findMany({ where: { eventId }, orderBy: [{ isActive: "desc" }, { kind: "asc" }, { createdAt: "asc" }], include: { _count: { select: { certificates: { where: { status: "VALID" } } } } } }),
    db.certificate.findMany({ where: { eventId }, orderBy: { issuedAt: "desc" }, take: 300, select: { id: true, number: true, recipientName: true, title: true, detail: true, status: true, issuedAt: true, revokedAt: true, revokedReason: true, verifyCode: true } }),
  ]);
  const eligible = await Promise.all(templates.map(async (t) => [t.id, (await eligibleRecipients(eventId, t.kind)).length] as const));
  return { event, templates: templates.map((t) => ({ ...t, eligible: eligible.find(([id]) => id === t.id)![1] })), certificates };
}

export async function getMyCertificates(actor: Actor) {
  return db.certificate.findMany({ where: { userId: actor.id }, orderBy: { issuedAt: "desc" }, select: { id: true, number: true, title: true, detail: true, status: true, issuedAt: true, revokedAt: true, revokedReason: true, verifyCode: true, event: { select: { name: true } } } });
}

/** Genel doğrulama: numara veya kod ile. Yalnızca belgede zaten yazan bilgiler ve geçerlilik durumu gösterilir. */
export async function verifyCertificate(code: string) {
  const cert = await db.certificate.findFirst({
    where: code.startsWith("BAUN-") ? { number: code } : { verifyCode: code },
    select: { number: true, recipientName: true, title: true, detail: true, status: true, issuedAt: true, revokedAt: true, revokedReason: true, contentHash: true, verifyCode: true, event: { select: { name: true, slug: true } } },
  });
  return cert;
}

/** PDF: belge sahibi veya etkinlik organizatörü. */
export async function getCertificatePdf(actor: Actor, certificateId: string) {
  const cert = await db.certificate.findUnique({ where: { id: certificateId }, include: { event: { select: { name: true, theme: { select: { primaryColor: true } } } } } });
  if (!cert) throw new NotFoundError("Sertifika bulunamadı.");
  if (cert.userId !== actor.id && !(await hasEventRole(actor, cert.eventId, ["ORGANIZER"]))) throw new NotFoundError("Sertifika bulunamadı.");
  const bytes = await renderCertificatePdf({
    number: cert.number, verifyCode: cert.verifyCode, recipientName: cert.recipientName, title: cert.title, body: cert.body, eventName: cert.event.name, issuedAt: cert.issuedAt,
    signatories: cert.signatories as { name: string; title: string | null }[], status: cert.status, accent: cert.event.theme?.primaryColor ?? null,
  });
  return { bytes, filename: `${cert.number}.pdf` };
}
