import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { requestApplicationAccess, verifyApplicationAccess, loadApplicationAccess, hashCredential, revokeApplicationAccess } from "@/modules/applications/access";
import { submitApplication, downloadTranscript, reviewStudentStatus, publishApplicationResult } from "@/modules/applications/service";
import { saveApplicationField, saveApplicationSettings, saveAcademicCatalog } from "@/modules/applications/settings";
import { getApplicationPage, getManageableApplication } from "@/modules/applications/queries";
import { enqueueEmail, processEmailBatch } from "@/modules/notifications/service";
import { sendMail } from "@/lib/mail";
import { validateTranscript } from "@/lib/storage";
import { applicationSchema } from "@/modules/applications/schemas";
import { DEFAULT_APPLICATION_FIELDS, MAX_TRANSCRIPT_BYTES } from "@/config/application-fields";
import { addMembership, createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF");
const pdf = () => new File([pdfBytes], "transkript.pdf", { type: "application/pdf" });
async function setup() {
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "APPLICATION", applicationOpensAt: new Date(Date.now() - 60_000), applicationClosesAt: new Date(Date.now() + 3_600_000), applicationSettings: { create: { isEnabled: true } } });
  await db.applicationFormField.createMany({ data: DEFAULT_APPLICATION_FIELDS.map(f => ({ ...f, eventId: event.id })) });
  const faculty = await db.faculty.create({ data: { name: "Test Fakültesi", departments: { create: { name: "Test Bölümü" } } }, include: { departments: true } });
  const input = { fullName: "Deneme Öğrenci", studentNumber: "202610001", phone: "05551112233", facultyId: faculty.id, departmentId: faculty.departments[0].id, departmentName: "", grade: "2", gpa: "3,25", category: "PROGRAMMER", version: 0, github: "https://github.com/example", portfolio: "", hasGameExperience: "no", technologies: "Godot", motivation: "Birlikte oyun geliştirmek", answers: {} };
  return { event, faculty, input };
}
async function verify(slug: string, email = "202610001@baun.edu.tr") {
  await requestApplicationAccess(slug, email);
  const mail = await db.emailOutbox.findFirstOrThrow({ where: { to: email }, orderBy: { createdAt: "desc" } });
  const token = new URL(mail.text.match(/https?:\/\/\S+\/verify\?token=\S+/)![0]).searchParams.get("token")!;
  return { ...(await verifyApplicationAccess(slug, token)), token };
}

describe("başvuru altyapısı", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("yalnızca üniversite alan adını kabul eder; hızlı tekrarı sınırlar", async () => {
    const { event } = await setup();
    await expect(requestApplicationAccess(event.slug, "aday@gmail.com")).rejects.toThrow();
    await requestApplicationAccess(event.slug, "202610001@baun.edu.tr");
    await expect(requestApplicationAccess(event.slug, "202610001@baun.edu.tr")).rejects.toThrow();
    expect(await db.emailOutbox.count()).toBe(1);
  });
  it("tek kullanımlık doğrulama ve farklı hashlenmiş oturum kullanır; etkinlikler ayrılır", async () => {
    const { event } = await setup(); const access = await verify(event.slug);
    expect(access.sessionToken).not.toBe(access.token);
    const stored = await db.applicationAccess.findFirstOrThrow();
    expect(stored.tokenHash).toBeNull(); expect(stored.sessionHash).toBe(hashCredential(access.sessionToken));
    await expect(verifyApplicationAccess(event.slug, access.token)).rejects.toThrow();
    expect(await loadApplicationAccess(event.id, access.token)).toBeNull();
    expect(await loadApplicationAccess(randomUUID(), access.sessionToken)).toBeNull();
    await revokeApplicationAccess(event.id, access.sessionToken);
    expect(await loadApplicationAccess(event.id, access.sessionToken)).toBeNull();
  });
  it("süresi dolan bağlantı ve oturumu reddeder; kişisel veriyi erişim olmadan döndürmez", async () => {
    const { event } = await setup(); const access = await verify(event.slug);
    await db.applicationAccess.updateMany({ data: { sessionExpiresAt: new Date(0), tokenHash: hashCredential(access.token), tokenExpiresAt: new Date(0) } });
    await expect(verifyApplicationAccess(event.slug, access.token)).rejects.toThrow();
    expect(await loadApplicationAccess(event.id, access.sessionToken)).toBeNull();
    expect((await getApplicationPage(event.slug)).application).toBeNull();
  });
  it("e-posta doğrulanmadan ve transkript olmadan başvuru oluşturmaz", async () => {
    const { event, input } = await setup();
    await expect(submitApplication(event.slug, undefined, input, pdf())).rejects.toThrow();
    const { sessionToken } = await verify(event.slug);
    await expect(submitApplication(event.slug, sessionToken, input)).rejects.toThrow();
    expect(await db.application.count()).toBe(0);
  });
  it("gerçek başvuruyu, dosya kaydını, denetimi ve bildirim kuyruğunu aynı iş akışında kaydeder", async () => {
    const { event, input } = await setup(); const { sessionToken } = await verify(event.slug);
    const result = await submitApplication(event.slug, sessionToken, input, pdf());
    const application = await db.application.findUniqueOrThrow({ where: { id: result.id }, include: { files: true } });
    expect(application.gpa.toString()).toBe("3.25"); expect(application.studentStatus).toBe("PENDING"); expect(application.hasGameExperience).toBe(false);
    expect(application.files).toHaveLength(1); expect(application.files[0].storageKey).not.toBe("transkript.pdf");
    expect(await db.auditLog.count({ where: { action: "application.submitted" } })).toBe(1);
    expect(await db.emailOutbox.count()).toBe(2);
  });
  it("e-postadaki öğrenci numarasıyla formun eşleşmesini ve bölüm sahipliğini kontrol eder", async () => {
    const { event, input } = await setup(); const { sessionToken } = await verify(event.slug);
    await expect(submitApplication(event.slug, sessionToken, { ...input, studentNumber: "999999999" }, pdf())).rejects.toThrow();
    const other = await db.faculty.create({ data: { name: "Başka fakülte" } });
    await expect(submitApplication(event.slug, sessionToken, { ...input, facultyId: other.id }, pdf())).rejects.toThrow();
    expect(await db.application.count()).toBe(0);
  });
  it("aynı öğrenci numarasının başka doğrulanmış e-postayla mükerrer başvurusunu engeller", async () => {
    const { event, input } = await setup(); const a = await verify(event.slug); const b = await verify(event.slug, "isim.soyisim@baun.edu.tr");
    await submitApplication(event.slug, a.sessionToken, input, pdf());
    await expect(submitApplication(event.slug, b.sessionToken, input, pdf())).rejects.toThrow(/ikinci başvuru/);
    expect(await db.application.count()).toBe(1);
  });
  it("eşzamanlı gönderimde tek kayıt oluşturur; eski sürüm güncellemesi reddedilir", async () => {
    const { event, input } = await setup(); const { sessionToken } = await verify(event.slug);
    const results = await Promise.allSettled([submitApplication(event.slug, sessionToken, input, pdf()), submitApplication(event.slug, sessionToken, input, pdf())]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    await expect(submitApplication(event.slug, sessionToken, input)).rejects.toThrow(/başka bir işlemle/);
  });
  it("transkript sürümlerini korur; yeniden yüklemede öğrencilik kontrolünü yeniler", async () => {
    const { event, input } = await setup(); const { sessionToken } = await verify(event.slug);
    const a = await submitApplication(event.slug, sessionToken, input, pdf());
    await db.application.update({ where: { id: a.id }, data: { studentStatus: "VERIFIED" } });
    await submitApplication(event.slug, sessionToken, { ...input, version: 1 }, pdf());
    expect(await db.storedFile.count({ where: { applicationId: a.id } })).toBe(2);
    expect((await db.application.findUniqueOrThrow({ where: { id: a.id } })).studentStatus).toBe("PENDING");
    await submitApplication(event.slug, sessionToken, { ...input, version: 2 });
    expect(await db.storedFile.count()).toBe(2);
  });
  it("dönem kapandığında yeni başvuruyu ve güncellemeyi kilitler, takip açık kalır", async () => {
    const { event, input } = await setup(); const { sessionToken } = await verify(event.slug);
    await submitApplication(event.slug, sessionToken, input, pdf());
    await db.event.update({ where: { id: event.id }, data: { applicationOpensAt: new Date(Date.now() - 120_000), applicationClosesAt: new Date(Date.now() - 60_000) } });
    await expect(submitApplication(event.slug, sessionToken, { ...input, version: 1 })).rejects.toThrow(/kapalı/);
    expect((await getApplicationPage(event.slug, sessionToken)).application?.email).toBe("202610001@baun.edu.tr");
  });
  it("dinamik alanların zorunluluğunu ve seçeneklerini sunucuda doğrular", async () => {
    const { event, input } = await setup(); const actor = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    await saveApplicationField(actor, event.id, { key: "availability", label: "Katılım", type: "SELECT", required: true, isActive: true, options: ["Tam gün"], sortOrder: 60 });
    const { sessionToken } = await verify(event.slug);
    await expect(submitApplication(event.slug, sessionToken, input, pdf())).rejects.toThrow(/dinamik/);
    await expect(submitApplication(event.slug, sessionToken, { ...input, answers: { availability: "Yanlış" } }, pdf())).rejects.toThrow(/dinamik/);
    const a = await submitApplication(event.slug, sessionToken, { ...input, answers: { availability: "Tam gün" } }, pdf());
    expect(await db.applicationAnswer.count({ where: { applicationId: a.id, value: "Tam gün" } })).toBe(1);
    await expect(saveApplicationField(actor, event.id, { key: "availability", label: "Katılım", type: "TEXT", required: true, isActive: true, options: [], sortOrder: 60 })).rejects.toThrow(/türü değiştirilemez/);
  });
  it("pasif alanların eski yanıtlarını silmez", async () => {
    const { event, input } = await setup(); const { sessionToken } = await verify(event.slug);
    const a = await submitApplication(event.slug, sessionToken, input, pdf());
    await db.applicationFormField.updateMany({ where: { eventId: event.id, key: "github" }, data: { isActive: false } });
    await submitApplication(event.slug, sessionToken, { ...input, github: "", version: 1 });
    expect((await db.application.findUniqueOrThrow({ where: { id: a.id } })).github).toBe(input.github);
  });
  it("organizatörün etkinlik ve dosya erişimini sınırlar; transkript public değildir", async () => {
    const { event, input } = await setup(); const { sessionToken } = await verify(event.slug); const a = await submitApplication(event.slug, sessionToken, input, pdf());
    const organizer = await createActor(); const outsider = await createActor(); await addMembership(event.id, organizer.id, "ORGANIZER");
    const file = await db.storedFile.findFirstOrThrow();
    await expect(getManageableApplication(outsider, event.id, a.id)).rejects.toThrow();
    await expect(downloadTranscript(outsider, event.id, a.id, file.id)).rejects.toThrow();
    await expect(downloadTranscript(organizer, event.id, randomUUID(), file.id)).rejects.toThrow();
    expect(await downloadTranscript(organizer, event.id, a.id, file.id)).toEqual(pdfBytes);
    await expect(saveApplicationSettings(outsider, event.id, { isEnabled: false, allowedEmailDomains: ["baun.edu.tr"] })).rejects.toThrow();
    await expect(saveAcademicCatalog(organizer, { facultyName: "Yetkisiz", isActive: true })).rejects.toThrow();
  });
  it("başvuru sonucunu erken açıklamaz; kabul için öğrencilik doğrulaması ve kontenjan arar", async () => {
    const { event, input } = await setup(); const { sessionToken } = await verify(event.slug); const a = await submitApplication(event.slug, sessionToken, input, pdf());
    const actor = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const result = { status: "ACCEPTED", message: "Kampa kabul edildin.", version: 1 };
    await expect(publishApplicationResult(actor, event.id, a.id, result)).rejects.toThrow(/aşamasında/);
    await db.event.update({ where: { id: event.id }, data: { phase: "CANDIDATE_REVIEW" } });
    await expect(publishApplicationResult(actor, event.id, a.id, result)).rejects.toThrow(/doğrulanmamış/);
    await reviewStudentStatus(actor, event.id, a.id, { status: "VERIFIED", note: "Transkript kontrol edildi.", version: 1 });
    await db.eventSettings.update({ where: { eventId: event.id }, data: { programmerQuota: 0 } });
    await expect(publishApplicationResult(actor, event.id, a.id, { ...result, version: 2 })).rejects.toThrow(/kontenjanı dolu/);
    await db.eventSettings.update({ where: { eventId: event.id }, data: { programmerQuota: 1 } });
    await publishApplicationResult(actor, event.id, a.id, { ...result, version: 2 });
    expect((await getApplicationPage(event.slug, sessionToken)).application?.status).toBe("ACCEPTED");
    await expect(publishApplicationResult(actor, event.id, a.id, { ...result, version: 3 })).rejects.toThrow(/zaten yayınlanmış/);
  });
  it("PDF türünü, içeriğini, boyutunu ve etkin eylemleri kontrol eder; boş sınıfı kabul etmez", async () => {
    const { input } = await setup();
    expect(applicationSchema.safeParse({ ...input, grade: "" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...input, gpa: "4.01" }).success).toBe(false);
    for (const f of [new File(["text"], "a.pdf", { type: "application/pdf" }), new File([pdfBytes], "a.exe", { type: "application/pdf" }), new File(["%PDF- /JavaScript"], "a.pdf", { type: "application/pdf" })]) await expect(async () => validateTranscript(f, new Uint8Array(await f.arrayBuffer()))).rejects.toThrow();
    expect(() => validateTranscript({ name: "a.pdf", type: "application/pdf", size: MAX_TRANSCRIPT_BYTES + 1 }, pdfBytes)).toThrow();
  });
  it("kalıcı kuyrukta tekilleştirir; iki worker aynı işi göndermez; SMTP yoksa gönderildi saymaz", async () => {
    const input = { dedupeKey: "test-mail", to: "test@baun.edu.tr", subject: "Deneme", text: "Deneme" };
    await enqueueEmail(db, input); await enqueueEmail(db, input);
    await Promise.all([processEmailBatch(), processEmailBatch()]);
    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = await db.emailOutbox.findFirstOrThrow(); expect(mail.status).toBe("DEVELOPMENT_LOGGED"); expect(mail.sentAt).toBeNull();
  });
  it("SMTP hatasında yeniden dener ve beşinci denemede başarısız işaretler", async () => {
    vi.mocked(sendMail).mockRejectedValue(new Error("SMTP unavailable"));
    await enqueueEmail(db, { dedupeKey: "retry", to: "test@baun.edu.tr", subject: "Deneme", text: "Deneme" });
    await processEmailBatch(); let mail = await db.emailOutbox.findFirstOrThrow(); expect(mail.status).toBe("PENDING"); expect(mail.attempts).toBe(1);
    await db.emailOutbox.update({ where: { id: mail.id }, data: { availableAt: new Date(0), attempts: 4 } });
    await processEmailBatch(); mail = await db.emailOutbox.findFirstOrThrow(); expect(mail.status).toBe("FAILED");
  });
});
