import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { readPrivateFile, stageTranscript } from "@/lib/storage";
import { storage } from "@/lib/storage-backend";
import { applyRetention, cleanupOrphanFiles, retentionCutoff, runScheduledRetention } from "@/modules/retention/service";
import { createTestEvent, resetDatabase } from "../helpers/factories";

const now = new Date("2030-06-15T12:00:00Z");
const pdf = () => new File(["%PDF-1.4\n%%EOF"], "transkript.pdf", { type: "application/pdf" });

async function application(eventId: string, facultyId: string, number: string) {
  const file = await stageTranscript(pdf());
  const app = await db.application.create({
    data: {
      eventId, facultyId, departmentName: "Bölüm", email: `${number}@baun.edu.tr`, emailVerifiedAt: now, fullName: "Gerçek Kişi", studentNumber: number, phone: "05551112233", grade: 2, gpa: "3.10", category: "PROGRAMMER",
      motivation: "Kişisel metin", github: "https://github.com/x", status: "ACCEPTED", manualDecision: "ACCEPTED", manualDecisionReason: "Kişisel gerekçe", files: { create: file },
    },
  });
  await db.applicationAccess.create({ data: { eventId, email: app.email } });
  return { app, key: file.storageKey };
}

describe("kişisel veri saklama süresi", () => {
  beforeEach(resetDatabase);

  it("yalnızca süresi dolan etkinliği anonimleştirir; deneme değiştirmez; ikinci çalıştırma etkisizdir", async () => {
    const faculty = await db.faculty.create({ data: { name: "Mühendislik" } });
    const old = await createTestEvent({ publishStatus: "ARCHIVED", startsAt: new Date("2028-01-01"), endsAt: new Date("2028-02-01") });
    const recent = await createTestEvent({ publishStatus: "ARCHIVED", startsAt: new Date("2029-08-01"), endsAt: new Date("2029-09-01") });
    const a = await application(old.id, faculty.id, "202010001");
    const b = await application(old.id, faculty.id, "202010002");
    const kept = await application(recent.id, faculty.id, "202010001");
    await db.emailOutbox.createMany({ data: [
      { dedupeKey: "eski", to: a.app.email, subject: "s", text: "t", status: "SENT", createdAt: new Date("2028-01-05") },
      { dedupeKey: "yeni", to: a.app.email, subject: "s", text: "t", status: "SENT", createdAt: new Date("2030-01-05") },
      { dedupeKey: "bekleyen", to: a.app.email, subject: "s", text: "t", status: "PENDING", createdAt: new Date("2028-01-05") },
    ] });

    const preview = await applyRetention(24, { dryRun: true, now });
    expect(preview).toMatchObject({ events: [{ id: old.id, applications: 2 }], files: 2, emails: 1 });
    expect((await db.application.findUniqueOrThrow({ where: { id: a.app.id } })).fullName).toBe("Gerçek Kişi");

    expect(await applyRetention(24, { now })).toMatchObject({ events: [{ id: old.id }], files: 2, emails: 1 });
    const row = await db.application.findUniqueOrThrow({ where: { id: a.app.id }, include: { files: true } });
    expect(row).toMatchObject({ fullName: "Silinmiş başvuru", phone: "", motivation: null, github: null, status: "ACCEPTED", facultyId: faculty.id, grade: 2, anonymizedAt: now, files: [] });
    expect(JSON.stringify(row)).not.toMatch(/202010001|Gerçek|Kişisel gerekçe/);
    for (const key of [a.key, b.key]) await expect(readPrivateFile(key)).rejects.toThrow();
    await expect(readPrivateFile(kept.key)).resolves.toBeTruthy();
    expect((await db.application.findUniqueOrThrow({ where: { id: kept.app.id } })).fullName).toBe("Gerçek Kişi");
    expect(await db.applicationAccess.findMany({ select: { eventId: true } })).toEqual([{ eventId: recent.id }]);
    expect((await db.emailOutbox.findMany({ orderBy: { dedupeKey: "asc" } })).map((e) => e.dedupeKey)).toEqual(["bekleyen", "yeni"]);
    expect(await db.auditLog.count({ where: { eventId: old.id, action: "retention.applications_anonymized" } })).toBe(1);
    expect((await applyRetention(24, { now })).events).toEqual([]);
  });

  it("süre tanımlı değilse zamanlanmış iş hiçbir şey yapmaz", async () => {
    expect(await runScheduledRetention()).toBeNull();
    expect(retentionCutoff(24, now).toISOString()).toBe("2028-06-15T12:00:00.000Z");
  });

  it("sahipsiz dosyaları bulur; kayıtlı, yeni ve tanımadığı dosyalara dokunmaz", async () => {
    const faculty = await db.faculty.create({ data: { name: "Fen" } });
    const event = await createTestEvent();
    const { key: used } = await application(event.id, faculty.id, "202010003");
    const orphan = randomUUID() + ".pdf";
    const orphanImage = `images/${randomUUID()}.webp`;
    const foreign = `yonetici-notu-${randomUUID()}.txt`;
    for (const key of [orphan, orphanImage, foreign]) await storage().put(key, Buffer.from("x"));
    expect((await cleanupOrphanFiles()).orphans).toEqual([]);
    const later = new Date(Date.now() + 25 * 3_600_000);
    const listed = await cleanupOrphanFiles({ now: later });
    expect(listed.orphans).toEqual(expect.arrayContaining([orphan, orphanImage]));
    expect(listed.orphans).not.toContain(used);
    expect(listed.orphans).not.toContain(foreign);
    expect(await storage().get(orphan)).toBeTruthy();
    await cleanupOrphanFiles({ now: later, apply: true });
    expect(await storage().get(orphan)).toBeNull();
    expect(await storage().get(used)).toBeTruthy();
    expect(await storage().get(foreign)).toBeTruthy();
    await storage().remove(foreign);
  });
});
