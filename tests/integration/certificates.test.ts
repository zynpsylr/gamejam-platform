import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { addDefaultTemplates, eligibleRecipients, issueCertificates, revokeCertificate, saveTemplate } from "@/modules/certificates/service";
import { getCertificatePdf, getCertificatesAdmin, getMyCertificates, verifyCertificate } from "@/modules/certificates/queries";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;

async function setup() {
  const now = Date.now();
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "COMPLETED", startsAt: new Date(now - 10 * 24 * H), endsAt: new Date(now - H) });
  const [organizer, a, b, jury, outsider] = await Promise.all(Array.from({ length: 5 }, () => createActor()));
  await db.eventMembership.createMany({ data: [
    { eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: a.id, role: "PARTICIPANT" }, { eventId: event.id, userId: b.id, role: "PARTICIPANT" }, { eventId: event.id, userId: jury.id, role: "JURY" },
  ] });
  const team = await db.team.create({ data: { eventId: event.id, number: 1, name: "Takım", members: { create: [{ eventId: event.id, userId: a.id, category: "PROGRAMMER" }] } } });
  const game = await db.game.create({ data: { eventId: event.id, teamId: team.id, title: "Oyun" } });
  await db.award.create({ data: { eventId: event.id, name: "Birincilik", gameId: game.id } });
  return { event, organizer, a, b, jury, outsider };
}

describe("sertifikalar", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("hak sahipleri türe göre belirlenir; sertifika benzersiz numarayla verilir, tekrar verilmez; yetkisiz kişi göremez", async () => {
    const { event, organizer, a, b, jury, outsider } = await setup();
    await expect(addDefaultTemplates(outsider, event.id)).rejects.toThrow(/bulunamadı/);
    await addDefaultTemplates(organizer, event.id);
    expect((await eligibleRecipients(event.id, "PARTICIPATION")).map((r) => r.userId)).toEqual([a.id]);
    expect((await eligibleRecipients(event.id, "AWARD")).map((r) => [r.userId, r.detail])).toEqual([[a.id, "Birincilik"]]);
    expect((await eligibleRecipients(event.id, "JURY")).map((r) => r.userId)).toEqual([jury.id]);
    expect(await eligibleRecipients(event.id, "ATTENDANCE")).toEqual([]);

    const templates = await db.certificateTemplate.findMany({ where: { eventId: event.id } });
    const award = templates.find((t) => t.kind === "AWARD")!;
    await expect(issueCertificates(a, award.id)).rejects.toThrow(/bulunamadı/);
    expect(await issueCertificates(organizer, award.id)).toEqual({ issued: 1, skipped: 0 });
    await expect(issueCertificates(organizer, award.id)).rejects.toThrow(/zaten/);
    await expect(issueCertificates(organizer, templates.find((t) => t.kind === "INSTRUCTOR")!.id)).rejects.toThrow(/hak sahibi/);
    await issueCertificates(organizer, templates.find((t) => t.kind === "PARTICIPATION")!.id);

    const mine = await getMyCertificates(a);
    expect(mine).toHaveLength(2);
    expect(mine.every((c) => /^BAUN-\d{4}-\d{6}$/.test(c.number) && /^[A-Z2-7]{20}$/.test(c.verifyCode))).toBe(true);
    expect(new Set(mine.map((c) => c.number)).size).toBe(2);
    expect(await getMyCertificates(b)).toEqual([]);
    const cert = await db.certificate.findFirstOrThrow({ where: { userId: a.id, detail: "Birincilik" } });
    expect(cert.body).toContain("Birincilik");
    expect(cert.body).not.toContain("{{");

    // PDF yalnızca sahip ve organizatör içindir.
    const pdf = await getCertificatePdf(a, cert.id);
    expect(Buffer.from(pdf.bytes).subarray(0, 5).toString()).toBe("%PDF-");
    await getCertificatePdf(organizer, cert.id);
    await expect(getCertificatePdf(b, cert.id)).rejects.toThrow(/bulunamadı/);
    await expect(getCertificatesAdmin(b, event.id)).rejects.toThrow(/bulunamadı/);

    expect(await db.notification.count({ where: { userId: a.id } })).toBe(2);
    expect(await db.auditLog.count({ where: { action: "certificate.issued" } })).toBe(2);
  });

  it("şablon değişikliği verilmiş belgeyi değiştirmez; iptal edilen belge doğrulamada iptal görünür ve yeniden verilebilir", async () => {
    const { event, organizer, a } = await setup();
    await saveTemplate(organizer, event.id, null, { name: "Katılım", kind: "PARTICIPATION", title: "Katılım Belgesi", body: "{{ad}} katıldı, {{etkinlik}}." });
    await expect(saveTemplate(organizer, event.id, null, { name: "Hatalı", kind: "PARTICIPATION", title: "Belge", body: "{{bilinmeyen}} alanı var" })).rejects.toThrow();
    const t = await db.certificateTemplate.findFirstOrThrow({ where: { eventId: event.id } });
    await issueCertificates(organizer, t.id);
    const cert = await db.certificate.findFirstOrThrow({ where: { userId: a.id } });
    await saveTemplate(organizer, event.id, t.id, { name: "Katılım", kind: "PARTICIPATION", title: "Yeni Başlık", body: "{{ad}} yeni metin.", version: t.version });
    expect((await db.certificate.findUniqueOrThrow({ where: { id: cert.id } })).title).toBe("Katılım Belgesi");

    expect((await verifyCertificate(cert.number))?.status).toBe("VALID");
    expect((await verifyCertificate(cert.verifyCode))?.recipientName).toBe(cert.recipientName);
    expect(await verifyCertificate("BAUN-2000-999999")).toBeNull();

    await expect(revokeCertificate(organizer, cert.id, { reason: "kısa" })).rejects.toThrow();
    await expect(revokeCertificate(a, cert.id, { reason: "Kendi belgemi iptal ediyorum" })).rejects.toThrow(/bulunamadı/);
    await revokeCertificate(organizer, cert.id, { reason: "Ad soyad hatalı yazılmış." });
    await expect(revokeCertificate(organizer, cert.id, { reason: "Ad soyad hatalı yazılmış." })).rejects.toThrow(/zaten/);
    const v = await verifyCertificate(cert.verifyCode);
    expect(v?.status).toBe("REVOKED");
    expect(v?.revokedReason).toContain("hatalı");
    expect(await db.auditLog.count({ where: { action: "certificate.revoked", entityId: cert.id } })).toBe(1);

    // İptalden sonra düzeltilmiş belge verilebilir (kısmi benzersiz indeks yalnızca geçerli belgeleri kapsar).
    expect((await issueCertificates(organizer, t.id)).issued).toBe(1);
    const again = await db.certificate.findFirstOrThrow({ where: { userId: a.id, status: "VALID" } });
    expect(again.title).toBe("Yeni Başlık");
    expect(again.number).not.toBe(cert.number);
  });
});
