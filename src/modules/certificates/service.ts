import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db, type DbTx } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError } from "@/lib/errors";
import type { CertificateKind } from "@/generated/prisma/enums";
import { writeAudit } from "@/modules/audit/service";
import { heldSessionIds } from "@/modules/attendance/queries";
import { summarizeAttendance } from "@/modules/attendance/rules";
import { lockEditableEvent } from "@/modules/events/lock";
import { enqueueEmail } from "@/modules/notifications/service";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { formatDate } from "@/utils/format";
import { DEFAULT_TEMPLATES, KIND_LABELS, fillTemplate, revokeSchema, templateSchema } from "./schemas";

const ROLE_TEXT = { INSTRUCTOR: "eğitmen", ASSISTANT_INSTRUCTOR: "yardımcı eğitmen", JURY: "jüri üyesi", ORGANIZER: "organizatör", PARTICIPANT: "katılımcı" } as const;

export async function saveTemplate(actor: Actor, eventId: string, templateId: string | null, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const { version, ...input } = templateSchema.parse(raw);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (!templateId) {
      const t = await tx.certificateTemplate.create({ data: { eventId, ...input } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "certificate_template.created", entityType: "CertificateTemplate", entityId: t.id });
      return t;
    }
    // Verilmiş sertifikalar dondurulmuş içeriği kullanır; şablon değişikliği yalnızca yeni verilecekleri etkiler.
    const changed = await tx.certificateTemplate.updateMany({ where: { id: templateId, eventId, version }, data: { ...input, version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Şablon başka biri tarafından değiştirildi. Sayfayı yenileyin.");
    await writeAudit(tx, { actorId: actor.id, eventId, action: "certificate_template.updated", entityType: "CertificateTemplate", entityId: templateId });
  });
}

export async function addDefaultTemplates(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (await tx.certificateTemplate.count({ where: { eventId } })) throw new ConflictError("Bu etkinlikte zaten şablon var.");
    await tx.certificateTemplate.createMany({ data: DEFAULT_TEMPLATES.map((t) => ({ eventId, ...t, signatory1Name: "Etkinlik Koordinatörü", signatory1Title: "Balıkesir Üniversitesi" })) });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "certificate_template.defaults_added", entityType: "Event", entityId: eventId });
  });
}

export type EligibleRecipient = { userId: string; name: string; email: string; role: string; detail: string };

/**
 * Şablon türüne göre hak sahipleri:
 * katılım → takımda yer alan (ayrılmamış) katılımcılar; devam → devam oranı eşiği karşılayanlar; ödül → ödül alan oyunun aktif takım üyeleri (ödül adı ayrıntı);
 * eğitmen/jüri/organizatör → ilgili rol.
 */
export async function eligibleRecipients(eventId: string, kind: CertificateKind, now = new Date()): Promise<EligibleRecipient[]> {
  const person = { select: { id: true, name: true, email: true, isActive: true } } as const;
  if (kind === "PARTICIPATION") {
    const rows = await db.teamMember.findMany({ where: { eventId, leftAt: null }, distinct: ["userId"], select: { user: person } });
    return rows.filter((r) => r.user.isActive).map((r) => ({ userId: r.user.id, name: r.user.name, email: r.user.email, role: ROLE_TEXT.PARTICIPANT, detail: "" }));
  }
  if (kind === "ATTENDANCE") {
    const [held, settings, participants] = await Promise.all([
      heldSessionIds(eventId, now),
      db.eventSettings.findUnique({ where: { eventId }, select: { minAttendanceRate: true } }),
      db.eventMembership.findMany({ where: { eventId, role: "PARTICIPANT" }, select: { user: { select: { ...person.select, attendances: { select: { sessionId: true, status: true } } } } } }),
    ]);
    const min = settings?.minAttendanceRate ?? 70;
    return participants.filter((p) => p.user.isActive).flatMap(({ user }) => {
      const s = summarizeAttendance(held, user.attendances.filter((a) => held.includes(a.sessionId)));
      return s.rate !== null && s.rate >= min ? [{ userId: user.id, name: user.name, email: user.email, role: ROLE_TEXT.PARTICIPANT, detail: "" }] : [];
    });
  }
  if (kind === "AWARD") {
    const awards = await db.award.findMany({ where: { eventId, isActive: true, gameId: { not: null } }, select: { name: true, game: { select: { team: { select: { members: { where: { leftAt: null }, select: { user: person } } } } } } } });
    return awards.flatMap((a) => (a.game?.team.members ?? []).filter((m) => m.user.isActive).map((m) => ({ userId: m.user.id, name: m.user.name, email: m.user.email, role: ROLE_TEXT.PARTICIPANT, detail: a.name })));
  }
  const roles = kind === "INSTRUCTOR" ? (["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] as const) : kind === "JURY" ? (["JURY"] as const) : (["ORGANIZER"] as const);
  const rows = await db.eventMembership.findMany({ where: { eventId, role: { in: [...roles] } }, orderBy: { role: "asc" }, select: { role: true, user: person } });
  const seen = new Set<string>();
  return rows.filter((r) => r.user.isActive && !seen.has(r.user.id) && seen.add(r.user.id)).map((r) => ({ userId: r.user.id, name: r.user.name, email: r.user.email, role: ROLE_TEXT[r.role as keyof typeof ROLE_TEXT], detail: "" }));
}

async function nextNumber(tx: DbTx, year: number) {
  const [{ nextval }] = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('certificate_number_seq')`;
  return `BAUN-${year}-${String(nextval).padStart(6, "0")}`;
}
/** 20 karakter base32 (100 bit): tahmin edilemez doğrulama kodu. */
function verifyCode() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  return [...randomBytes(20)].map((b) => alphabet[b % 32]).join("");
}

/** Şablon için hak sahiplerine, henüz geçerli sertifikası olmayanlara sertifika verir; içerik dondurulur ve kişiye bildirim gider. */
export async function issueCertificates(actor: Actor, templateId: string) {
  const template = await db.certificateTemplate.findUnique({ where: { id: templateId }, include: { event: { select: { id: true, name: true, year: true, endsAt: true } } } });
  if (!template) throw new NotFoundError("Şablon bulunamadı.");
  await requireEventOrganizer(actor, template.eventId);
  if (!template.isActive) throw new ConflictError("Pasif şablonla sertifika verilemez.");
  const recipients = await eligibleRecipients(template.eventId, template.kind);
  if (!recipients.length) throw new ConflictError(`${KIND_LABELS[template.kind]} sertifikası için hak sahibi bulunamadı.`);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, template.eventId);
    const existing = await tx.certificate.findMany({ where: { templateId, status: "VALID" }, select: { userId: true, detail: true } });
    const has = new Set(existing.map((e) => e.userId + "|" + e.detail));
    const issuedAt = new Date();
    const signatories = [[template.signatory1Name, template.signatory1Title], [template.signatory2Name, template.signatory2Title]].filter(([n]) => n).map(([name, title]) => ({ name: name!, title: title ?? null }));
    let issued = 0;
    for (const r of recipients) {
      if (has.has(r.userId + "|" + r.detail)) continue;
      has.add(r.userId + "|" + r.detail);
      const body = fillTemplate(template.body, { ad: r.name, etkinlik: template.event.name, rol: r.role, odul: r.detail, tarih: formatDate(issuedAt) });
      const number = await nextNumber(tx, template.event.year);
      const code = verifyCode();
      const contentHash = createHash("sha256").update(JSON.stringify([number, r.name, template.title, body, r.detail, signatories, issuedAt.toISOString()])).digest("hex");
      const cert = await tx.certificate.create({ data: { number, verifyCode: code, eventId: template.eventId, templateId, userId: r.userId, recipientName: r.name, title: template.title, body, detail: r.detail, signatories, contentHash, issuedAt, issuedById: actor.id } });
      await enqueueEmail(tx, { dedupeKey: `certificate-issued:${cert.id}`, to: r.email, subject: `${template.event.name} · Sertifikan hazır`, text: `${template.title} belgen hazırlandı (No: ${number}).\nBelgelerim sayfasından PDF olarak indirebilirsin.\n\n${env().APP_URL}/certificates` });
      issued += 1;
    }
    if (!issued) throw new ConflictError("Tüm hak sahiplerinin bu şablonla geçerli belgesi zaten var.");
    await writeAudit(tx, { actorId: actor.id, eventId: template.eventId, action: "certificate.issued", entityType: "CertificateTemplate", entityId: templateId, metadata: { issued } });
    return { issued, skipped: recipients.length - issued };
  });
}

export async function revokeCertificate(actor: Actor, certificateId: string, raw: unknown) {
  const { reason } = revokeSchema.parse(raw);
  const cert = await db.certificate.findUnique({ where: { id: certificateId }, select: { eventId: true, number: true, user: { select: { email: true } } } });
  if (!cert) throw new NotFoundError("Sertifika bulunamadı.");
  await requireEventOrganizer(actor, cert.eventId);
  await db.$transaction(async (tx) => {
    const changed = await tx.certificate.updateMany({ where: { id: certificateId, status: "VALID" }, data: { status: "REVOKED", revokedAt: new Date(), revokedReason: reason, revokedById: actor.id } });
    if (!changed.count) throw new ConflictError("Sertifika zaten iptal edilmiş.");
    await writeAudit(tx, { actorId: actor.id, eventId: cert.eventId, action: "certificate.revoked", entityType: "Certificate", entityId: certificateId, metadata: { number: cert.number, reason } });
    await enqueueEmail(tx, { dedupeKey: `certificate-revoked:${certificateId}`, to: cert.user.email, subject: `Sertifika iptal edildi (${cert.number})`, text: `${cert.number} numaralı belgeniz iptal edildi.\nGerekçe: ${reason}\n\n${env().APP_URL}/certificates` });
  });
}
