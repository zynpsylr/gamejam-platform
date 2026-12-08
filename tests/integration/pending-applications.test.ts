import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { beginApplication, confirmApplicationCode, resendApplicationCode, cleanupPendingApplications, getPendingApplication } from "@/modules/applications/pending";
import { getApplicationAdminPage } from "@/modules/applications/queries";
import { verifyApplicationAccess, loadApplicationAccess } from "@/modules/applications/access";
import { processEmailBatch } from "@/modules/notifications/service";
import { sendMail } from "@/lib/mail";
import { readPrivateFile, stageTranscript } from "@/lib/storage";
import { DEFAULT_APPLICATION_FIELDS } from "@/config/application-fields";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const pdf = () => new File(["%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF"], "transkript.pdf", { type: "application/pdf" });
async function setup() {
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "APPLICATION", applicationOpensAt: new Date(Date.now() - 60_000), applicationClosesAt: new Date(Date.now() + 3_600_000), applicationSettings: { create: { isEnabled: true } } });
  await db.applicationFormField.createMany({ data: DEFAULT_APPLICATION_FIELDS.map(f => ({ ...f, eventId: event.id })) });
  const faculty = await db.faculty.create({ data: { name: "Test Fakültesi", departments: { create: { name: "Test Bölümü" } } }, include: { departments: true } });
  const input = { email: "202612345@baun.edu.tr", fullName: "Başvuru Öğrencisi", studentNumber: "202612345", phone: "05551112233", facultyId: faculty.id, departmentId: faculty.departments[0].id, departmentName: "", grade: "3", gpa: "3,50", category: "DESIGNER", version: 0, answers: {} };
  return { event, input };
}
async function latestCode() {
  const mail = await db.emailOutbox.findFirstOrThrow({ where: { dedupeKey: { startsWith: "pending-code:" } }, orderBy: { createdAt: "desc" } });
  return mail.text.match(/kodun: (\d{6})/)![1];
}
describe("form sonrası e-posta kodu", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });
  it("hesap açmadan geçici kayıt oluşturur, değerlendirme listesine koymaz ve kontenjan ayırmaz", async () => {
    const { event, input } = await setup();
    await db.eventSettings.update({ where: { eventId: event.id }, data: { designerQuota: 0 } });
    const pending = await beginApplication(event.slug, input, pdf());
    expect(await db.application.count()).toBe(0); expect(await db.user.count()).toBe(0); expect(await db.account.count()).toBe(0);
    const row = await db.pendingApplication.findFirstOrThrow(); const code = await latestCode();
    expect(row.codeHash).not.toContain(code); expect(row.sessionHash).not.toBe(pending.token);
    expect((await getPendingApplication(event.id, pending.token))?.email).toBe(input.email);
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    expect((await getApplicationAdminPage(admin, event.id)).total).toBe(0);
    const result = await confirmApplicationCode(event.slug, pending.token, code);
    const app = await db.application.findUniqueOrThrow({ where: { id: result.id } });
    expect(app.emailVerifiedAt).toBeInstanceOf(Date); expect(app.studentStatus).toBe("PENDING"); expect(app.status).toBe("SUBMITTED");
    expect(await db.pendingApplication.count()).toBe(0); expect(await db.storedFile.count()).toBe(1);
    expect((await loadApplicationAccess(event.id, result.sessionToken))?.email).toBe(input.email);
    expect(await db.account.count()).toBe(0);
  });
  it("yanlış kodu sayar ve beşinci yanlış denemeden sonra doğru kodu da engeller", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf()); const code = await latestCode(); const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) await expect(confirmApplicationCode(event.slug, p.token, wrong)).rejects.toThrow(/yanlış/);
    expect((await db.pendingApplication.findFirstOrThrow()).attempts).toBe(5);
    await expect(confirmApplicationCode(event.slug, p.token, code)).rejects.toThrow(/sınırına/);
    expect(await db.application.count()).toBe(0);
  });
  it("kod ve geçici oturum süresini kontrol eder; yabancı tarayıcı erişemez", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf()); const code = await latestCode();
    await expect(confirmApplicationCode(event.slug, randomBytes(32).toString("base64url"), code)).rejects.toThrow(/oturumu/);
    await db.pendingApplication.updateMany({ data: { codeExpiresAt: new Date(0) } });
    await expect(confirmApplicationCode(event.slug, p.token, code)).rejects.toThrow(/süresi/);
    await db.pendingApplication.updateMany({ data: { expiresAt: new Date(0) } });
    expect(await getPendingApplication(event.id, p.token)).toBeNull();
  });
  it("yeniden göndermede bekleme uygular; önceki kodu iptal eder ve kayıt çoğalmaz", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf()); const old = await latestCode();
    await expect(resendApplicationCode(event.slug, p.token)).rejects.toThrow(/60 saniye/);
    await db.pendingApplication.updateMany({ data: { lastSentAt: new Date(Date.now() - 61_000) } });
    await resendApplicationCode(event.slug, p.token); const next = await latestCode();
    expect(await db.pendingApplication.count()).toBe(1); expect(await db.emailOutbox.count()).toBe(2);
    if (next !== old) await expect(confirmApplicationCode(event.slug, p.token, old)).rejects.toThrow(/yanlış/);
    await confirmApplicationCode(event.slug, p.token, next);
  });
  it("yeniden gönderme yanlış deneme sayacını sıfırlamaz ve gönderme sınırını aşmaz", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf());
    await db.pendingApplication.updateMany({ data: { lastSentAt: new Date(Date.now() - 61_000), attempts: 4 } });
    await resendApplicationCode(event.slug, p.token);
    expect((await db.pendingApplication.findFirstOrThrow()).attempts).toBe(4);
    await db.pendingApplication.updateMany({ data: { lastSentAt: new Date(Date.now() - 61_000), sendCount: 5 } });
    await expect(resendApplicationCode(event.slug, p.token)).rejects.toThrow(/gönderme sınırına/);
  });
  it("tekrarlanan form gönderimi bekleyen kaydı ve dosyayı değiştirmez", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf()); const before = await db.pendingApplication.findFirstOrThrow();
    await beginApplication(event.slug, { ...input, fullName: "Değiştirme Denemesi" }, pdf(), p.token);
    expect((await db.pendingApplication.findFirstOrThrow()).storageKey).toBe(before.storageKey);
    expect(await db.pendingApplication.count()).toBe(1); expect(await db.emailOutbox.count()).toBe(1);
    await expect(beginApplication(event.slug, input, pdf())).rejects.toThrow(/bekleyen/);
  });
  it("tek kullanımlık kodu eşzamanlı tüketimde yalnızca bir kez kesinleştirir", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf()); const code = await latestCode();
    const outcomes = await Promise.allSettled([confirmApplicationCode(event.slug, p.token, code), confirmApplicationCode(event.slug, p.token, code)]);
    expect(outcomes.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.application.count()).toBe(1);
    await expect(beginApplication(event.slug, input, pdf())).rejects.toThrow(/kesinleşmiş/);
  });
  it("aynı öğrenciye ait farklı bekleyen e-postalar ikinci kesin başvuru oluşturamaz", async () => {
    const { event, input } = await setup(); const a = await beginApplication(event.slug, input, pdf()); const codeA = await latestCode();
    const b = await beginApplication(event.slug, { ...input, email: "isim.soyisim@baun.edu.tr" }, pdf()); const codeB = await latestCode();
    await confirmApplicationCode(event.slug, a.token, codeA);
    await expect(confirmApplicationCode(event.slug, b.token, codeB)).rejects.toThrow(/ikinci kesin/);
    expect(await db.application.count()).toBe(1);
  });
  it("yayın, tarihler, alan adı, dinamik alan ve PDF içeriğini form gönderiminde kontrol eder", async () => {
    const { event, input } = await setup();
    await expect(beginApplication(event.slug, { ...input, email: "test@gmail.com" }, pdf())).rejects.toThrow(/üniversite/);
    await expect(beginApplication(event.slug, input, new File(["%PDF-1.4 not a PDF"], "a.pdf", { type: "application/pdf" }))).rejects.toThrow(/geçerli bir PDF/);
    await db.applicationFormField.updateMany({ where: { eventId: event.id, key: "motivation" }, data: { required: true } });
    await expect(beginApplication(event.slug, input, pdf())).rejects.toThrow(/dinamik/);
    await db.event.update({ where: { id: event.id }, data: { phase: "PRE_APPLICATION" } });
    await expect(beginApplication(event.slug, input, pdf())).rejects.toThrow(/kapalı/);
    expect(await db.pendingApplication.count()).toBe(0);
  });
  it("süre kapandıktan sonra kod onayı ve yeniden gönderme yapmaz", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf()); const code = await latestCode();
    await db.event.update({ where: { id: event.id }, data: { applicationOpensAt: new Date(Date.now() - 120_000), applicationClosesAt: new Date(Date.now() - 60_000) } });
    await expect(confirmApplicationCode(event.slug, p.token, code)).rejects.toThrow(/kapalı/);
    await expect(resendApplicationCode(event.slug, p.token)).rejects.toThrow(/kapalı/);
  });
  it("SMTP başarısızlığında geçici kayıt ve kod korunur, yeniden gönderim mümkündür", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf());
    vi.mocked(sendMail).mockRejectedValue(new Error("SMTP unavailable")); await processEmailBatch();
    expect(await db.pendingApplication.count()).toBe(1); expect((await db.emailOutbox.findFirstOrThrow()).status).toBe("PENDING");
    await db.pendingApplication.updateMany({ data: { lastSentAt: new Date(Date.now() - 61_000) } });
    await resendApplicationCode(event.slug, p.token); await confirmApplicationCode(event.slug, p.token, await latestCode());
    const tracking = await db.emailOutbox.findFirstOrThrow({ where: { dedupeKey: { startsWith: "application-confirmed:" } } });
    const link = tracking.text.match(/https?:\/\/\S+\/verify\?token=\S+/)![0];
    const verified = await verifyApplicationAccess(event.slug, new URL(link).searchParams.get("token")!);
    expect(verified.sessionToken).toBeTruthy();
  });
  it("24 saat dolan geçici kayıt ve dosyasını temizler, kesinleşmiş dosyayı korur", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf()); const expired = await db.pendingApplication.findFirstOrThrow();
    await db.pendingApplication.updateMany({ data: { expiresAt: new Date(0) } });
    expect(await cleanupPendingApplications()).toBe(1); await expect(readPrivateFile(expired.storageKey)).rejects.toThrow();
    const other = await beginApplication(event.slug, input, pdf()); await confirmApplicationCode(event.slug, other.token, await latestCode());
    const file = await db.storedFile.findFirstOrThrow();
    await cleanupPendingApplications(new Date(Date.now() + 48 * 3_600_000)); expect(await readPrivateFile(file.storageKey)).toBeTruthy();
    expect(await db.application.count()).toBe(1); expect(p.token).toBeTruthy();
  });
  it("doğrulama öncesi değişmiş dosyayı kesin başvuruya taşımaz", async () => {
    const { event, input } = await setup(); const p = await beginApplication(event.slug, input, pdf()); const code = await latestCode();
    const pending = await db.pendingApplication.findFirstOrThrow();
    await writeFile(path.resolve(env().STORAGE_DIR, pending.storageKey), "corrupted");
    await expect(confirmApplicationCode(event.slug, p.token, code)).rejects.toThrow(/dosyası doğrulanamadı/);
    expect(await db.application.count()).toBe(0); expect(await db.pendingApplication.count()).toBe(1);
  });
  it("işlem çökmesinden kalan sahipsiz yüklemeyi süresi dolunca temizler", async () => {
    const orphan = await stageTranscript(pdf());
    await cleanupPendingApplications(new Date(Date.now() + 48 * 3_600_000));
    await expect(readPrivateFile(orphan.storageKey)).rejects.toThrow();
  });
  it("kuyrukta beklerken süresi dolan kodu e-postayla göndermez", async () => {
    const { event, input } = await setup(); await beginApplication(event.slug, input, pdf());
    await db.pendingApplication.updateMany({ data: { codeExpiresAt: new Date(0) } });
    await processEmailBatch();
    expect(sendMail).not.toHaveBeenCalled();
    expect((await db.emailOutbox.findFirstOrThrow()).status).toBe("FAILED");
    expect(await db.pendingApplication.count()).toBe(1);
  });
});
