import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { hashCredential } from "@/modules/applications/access";
import { publishApplicationResult } from "@/modules/applications/service";
import { expireOverdueAdmissions, inviteFromWaitlist, publishRankedResults, respondToAdmission, saveAdmissionRules, saveCriterion, saveReview, setManualDecision } from "@/modules/admissions/service";
import { getApplicationReviews, getRankingPage, loadRanking } from "@/modules/admissions/queries";
import { changePhase } from "@/modules/events/service";
import type { ApplicationCategory, StudentVerificationStatus } from "@/generated/prisma/enums";
import { addMembership, createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));

let seq = 0;
async function setup(quota = { programmerQuota: 2, designerQuota: 1 }) {
  const event = await createTestEvent({
    publishStatus: "PUBLISHED",
    phase: "CANDIDATE_REVIEW",
    applicationOpensAt: new Date(Date.now() - 20 * 86_400_000),
    applicationClosesAt: new Date(Date.now() - 86_400_000),
    startsAt: new Date(Date.now() + 10 * 86_400_000),
    endsAt: new Date(Date.now() + 20 * 86_400_000),
    applicationSettings: { create: { isEnabled: true, invitationResponseHours: 48 } },
  });
  await db.eventSettings.update({ where: { eventId: event.id }, data: quota });
  const faculty = await db.faculty.create({ data: { name: "Fakülte " + ++seq } });
  const organizer = await createActor();
  const second = await createActor();
  await addMembership(event.id, organizer.id, "ORGANIZER");
  await addMembership(event.id, second.id, "ORGANIZER");
  const motivation = await saveCriterion(organizer, event.id, { name: "Motivasyon", weight: 60, maxScore: 10, isActive: true, sortOrder: 1 });
  const portfolio = await saveCriterion(organizer, event.id, { name: "Portfolyo", weight: 40, maxScore: 5, isActive: true, sortOrder: 2 });
  return { event, faculty, organizer, second, motivation, portfolio };
}
async function apply(eventId: string, facultyId: string, o: { category?: ApplicationCategory; studentStatus?: StudentVerificationStatus; grade?: number; gpa?: number; studentNumber?: string; createdAt?: Date } = {}) {
  seq += 1;
  const studentNumber = o.studentNumber ?? String(202700000 + seq);
  return db.application.create({
    data: {
      eventId, facultyId, email: studentNumber + "@baun.edu.tr", emailVerifiedAt: new Date(), fullName: "Aday " + seq, studentNumber, phone: "05550000000", departmentName: "Bilgisayar",
      grade: o.grade ?? 1, gpa: o.gpa ?? 3, category: o.category ?? "PROGRAMMER", studentStatus: o.studentStatus ?? "VERIFIED", status: "UNDER_REVIEW", ...(o.createdAt ? { createdAt: o.createdAt } : {}),
    },
  });
}
async function accessFor(eventId: string, email: string) {
  const token = randomBytes(32).toString("base64url");
  const session = { sessionHash: hashCredential(token), sessionExpiresAt: new Date(Date.now() + 3_600_000) };
  await db.applicationAccess.upsert({ where: { eventId_email: { eventId, email } }, create: { eventId, email, ...session }, update: session });
  return token;
}

describe("aday değerlendirme ve kabul", () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" });
  });

  it("kriterleri yalnızca organizatör yönetir; ağırlık aralığı ve puanlanmış kriterin ölçeği korunur", async () => {
    const { event, organizer, motivation, faculty } = await setup();
    const outsider = await createActor();
    await expect(saveCriterion(outsider, event.id, { name: "X", weight: 10, maxScore: 10, isActive: true, sortOrder: 0 })).rejects.toThrow();
    await expect(saveCriterion(organizer, event.id, { name: "Sıfır", weight: 0, maxScore: 10, isActive: true, sortOrder: 0 })).rejects.toThrow();
    await expect(saveCriterion(organizer, event.id, { name: "Motivasyon", weight: 10, maxScore: 10, isActive: true, sortOrder: 0 })).rejects.toThrow(/aynı adlı/);
    const a = await apply(event.id, faculty.id);
    const criteria = await db.applicationCriterion.findMany({ where: { eventId: event.id } });
    await saveReview(organizer, event.id, a.id, { scores: Object.fromEntries(criteria.map((c) => [c.id, 1])) });
    await expect(saveCriterion(organizer, event.id, { id: motivation.id, name: "Motivasyon", weight: 60, maxScore: 20, isActive: true, sortOrder: 1 })).rejects.toThrow(/en yüksek puanı/);
    await saveCriterion(organizer, event.id, { id: motivation.id, name: "Motivasyon", weight: 70, maxScore: 10, isActive: true, sortOrder: 1 });
    expect((await db.applicationCriterion.findUniqueOrThrow({ where: { id: motivation.id } })).weight).toBe(70);
    expect(await db.auditLog.count({ where: { action: "admission.criterion_updated" } })).toBe(1);
  });

  it("organizatör puanları bağımsızdır; eksik veya sınır dışı puan ve yetkisiz erişim reddedilir", async () => {
    const { event, faculty, organizer, second, motivation, portfolio } = await setup();
    const a = await apply(event.id, faculty.id);
    await expect(saveReview(organizer, event.id, a.id, { scores: { [motivation.id]: 5 } })).rejects.toThrow(/Tüm kriterleri/);
    await expect(saveReview(organizer, event.id, a.id, { scores: { [motivation.id]: 11, [portfolio.id]: 1 } })).rejects.toThrow(/Tüm kriterleri/);
    await expect(saveReview(await createActor(), event.id, a.id, { scores: { [motivation.id]: 5, [portfolio.id]: 5 } })).rejects.toThrow();
    await saveReview(organizer, event.id, a.id, { scores: { [motivation.id]: 10, [portfolio.id]: 5 }, note: "Güçlü motivasyon" });
    await saveReview(second, event.id, a.id, { scores: { [motivation.id]: 6, [portfolio.id]: 3 } });
    await saveReview(second, event.id, a.id, { scores: { [motivation.id]: 6, [portfolio.id]: 3 }, note: "İkinci görüş" });
    const reviews = await db.applicationReview.findMany({ where: { applicationId: a.id }, include: { scores: true } });
    expect(reviews).toHaveLength(2);
    expect(reviews.find((r) => r.reviewerId === organizer.id)?.note).toBe("Güçlü motivasyon");
    const view = await getApplicationReviews(second, event.id, a.id);
    expect(view.own?.note).toBe("İkinci görüş");
    const ranking = await loadRanking(db, event.id, new Date());
    expect(ranking.categories[0].rows[0].score.total).toBe(80);
  });

  it("sonuçları sıralamaya göre kontenjan içinde yayınlar, davet ve bildirimleri aynı işlemde oluşturur", async () => {
    const { event, faculty, organizer, motivation, portfolio } = await setup();
    const scores = (m: number, p: number) => ({ scores: { [motivation.id]: m, [portfolio.id]: p } });
    const top = await apply(event.id, faculty.id);
    const second = await apply(event.id, faculty.id, { gpa: 3.8 });
    const third = await apply(event.id, faculty.id, { gpa: 3.1 });
    const notStudent = await apply(event.id, faculty.id, { studentStatus: "REJECTED" });
    const pending = await apply(event.id, faculty.id, { category: "DESIGNER", studentStatus: "PENDING" });
    await saveReview(organizer, event.id, top.id, scores(10, 5));
    await saveReview(organizer, event.id, second.id, scores(7, 3));
    await expect(publishRankedResults(organizer, event.id)).rejects.toThrow(/Öğrencilik kontrolü bekleyen/);
    await db.application.update({ where: { id: pending.id }, data: { studentStatus: "VERIFIED" } });
    await expect(publishRankedResults(organizer, event.id)).rejects.toThrow(/Değerlendirilmemiş/);
    await saveReview(organizer, event.id, third.id, scores(7, 3));
    await saveReview(organizer, event.id, pending.id, scores(2, 2));
    const counts = await publishRankedResults(organizer, event.id);
    expect(counts).toEqual({ ACCEPTED: 3, WAITLISTED: 1, REJECTED: 1 });
    const rows = await db.application.findMany({ where: { eventId: event.id }, include: { admission: true } });
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(byId[top.id]).toMatchObject({ status: "ACCEPTED", rankPosition: 1 });
    expect(byId[second.id]).toMatchObject({ status: "ACCEPTED", rankPosition: 2 });
    expect(byId[third.id]).toMatchObject({ status: "WAITLISTED", rankPosition: 3 });
    expect(byId[notStudent.id]).toMatchObject({ status: "REJECTED", rankPosition: null });
    expect(byId[pending.id].status).toBe("ACCEPTED");
    expect(byId[top.id].admission?.status).toBe("INVITED");
    expect(byId[top.id].admission!.responseDeadline.getTime() - byId[top.id].admission!.invitedAt.getTime()).toBe(48 * 3_600_000);
    expect(byId[third.id].admission).toBeNull();
    expect(await db.emailOutbox.count()).toBe(5);
    expect(await db.auditLog.count({ where: { action: "application.result_published" } })).toBe(5);
    await expect(publishRankedResults(organizer, event.id)).rejects.toThrow(/Sonucu açıklanacak başvuru yok/);
    await expect(saveReview(organizer, event.id, top.id, scores(1, 1))).rejects.toThrow(/yayınlanan/);
    await expect(saveCriterion(organizer, event.id, { name: "Yeni", weight: 10, maxScore: 10, isActive: true, sortOrder: 3 })).rejects.toThrow(/kriterler değiştirilemez/);
    const page = await getRankingPage(organizer, event.id);
    expect(page.published).toHaveLength(5);
  });

  it("sonuç yalnızca karar aşamalarında yayınlanır; aynı anda iki yayın kontenjanı aşamaz", async () => {
    const { event, faculty, organizer, second: other, motivation, portfolio } = await setup({ programmerQuota: 1, designerQuota: 0 });
    const a = await apply(event.id, faculty.id); const b = await apply(event.id, faculty.id);
    for (const app of [a, b]) await saveReview(organizer, event.id, app.id, { scores: { [motivation.id]: 5, [portfolio.id]: 5 } });
    await db.event.update({ where: { id: event.id }, data: { phase: "APPLICATION" } });
    await expect(publishRankedResults(organizer, event.id)).rejects.toThrow(/aşamasında/);
    await db.event.update({ where: { id: event.id }, data: { phase: "CANDIDATE_REVIEW" } });
    const results = await Promise.allSettled([publishRankedResults(organizer, event.id), publishRankedResults(other, event.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.application.count({ where: { eventId: event.id, status: "ACCEPTED" } })).toBe(1);
    expect(await db.admission.count()).toBe(1);
  });

  it("gerekçeli manuel karar sıralamayı geçersiz kılar ve denetim kaydına yazılır", async () => {
    const { event, faculty, organizer, motivation, portfolio } = await setup({ programmerQuota: 1, designerQuota: 0 });
    const strong = await apply(event.id, faculty.id); const weak = await apply(event.id, faculty.id);
    await saveReview(organizer, event.id, strong.id, { scores: { [motivation.id]: 10, [portfolio.id]: 5 } });
    await saveReview(organizer, event.id, weak.id, { scores: { [motivation.id]: 1, [portfolio.id]: 1 } });
    await expect(setManualDecision(organizer, event.id, weak.id, { decision: "ACCEPTED", reason: "", version: 1 })).rejects.toThrow();
    await setManualDecision(organizer, event.id, weak.id, { decision: "ACCEPTED", reason: "Önceki kampın mentörü önerdi", version: 1 });
    await expect(setManualDecision(organizer, event.id, weak.id, { decision: "", reason: "", version: 1 })).rejects.toThrow(/değişmiş/);
    await publishRankedResults(organizer, event.id);
    expect((await db.application.findUniqueOrThrow({ where: { id: weak.id } })).status).toBe("ACCEPTED");
    expect((await db.application.findUniqueOrThrow({ where: { id: strong.id } })).status).toBe("WAITLISTED");
    expect(await db.auditLog.count({ where: { action: "admission.manual_decision_set", entityId: weak.id } })).toBe(1);
  });

  it("katılım onayında hesap oluşturur ve katılımcı yapar; mevcut hesabı yeniden kullanır", async () => {
    const { event, faculty, organizer } = await setup({ programmerQuota: 2, designerQuota: 0 });
    const a = await apply(event.id, faculty.id); const b = await apply(event.id, faculty.id);
    const existing = await db.user.create({ data: { name: "Mevcut Hesap", email: b.email, accounts: { create: { providerId: "credential", accountId: "x", password: "hash" } } } });
    for (const app of [a, b]) await db.application.update({ where: { id: app.id }, data: { version: 1 } });
    await publishApplicationResult(organizer, event.id, a.id, { status: "ACCEPTED", message: "Kabul edildin.", version: 1 });
    await publishApplicationResult(organizer, event.id, b.id, { status: "ACCEPTED", message: "Kabul edildin.", version: 1 });
    await expect(respondToAdmission(event.slug, undefined, "confirm")).rejects.toThrow();
    const tokenA = await accessFor(event.id, a.email);
    const resultA = await respondToAdmission(event.slug, tokenA, "confirm");
    expect(resultA).toEqual({ status: "CONFIRMED", activation: "sent" });
    const userA = await db.user.findUniqueOrThrow({ where: { email: a.email }, include: { eventMemberships: true } });
    expect(userA.eventMemberships).toMatchObject([{ eventId: event.id, role: "PARTICIPANT" }]);
    expect(await db.verification.count({ where: { value: userA.id } })).toBe(1);
    expect((await db.emailOutbox.findFirstOrThrow({ where: { dedupeKey: { startsWith: "admission-activation:" } } })).text).toContain("/reset-password?token=");
    await expect(respondToAdmission(event.slug, tokenA, "decline")).rejects.toThrow(/daha önce yanıt/);
    const resultB = await respondToAdmission(event.slug, await accessFor(event.id, b.email), "confirm");
    expect(resultB.activation).toBe("existing_account");
    expect(await db.user.count({ where: { email: b.email } })).toBe(1);
    expect(await db.eventMembership.count({ where: { userId: existing.id, eventId: event.id, role: "PARTICIPANT" } })).toBe(1);
    expect((await db.admission.findUniqueOrThrow({ where: { applicationId: b.id } })).userId).toBe(existing.id);
  });

  it("reddedilen ve süresi dolan davetin koltuğunu yedeğe verir; eşzamanlı yedek daveti kontenjanı aşmaz", async () => {
    const { event, faculty, organizer, second, motivation, portfolio } = await setup({ programmerQuota: 1, designerQuota: 0 });
    const first = await apply(event.id, faculty.id); const w1 = await apply(event.id, faculty.id); const w2 = await apply(event.id, faculty.id);
    for (const [app, m] of [[first, 10], [w1, 8], [w2, 6]] as const) await saveReview(organizer, event.id, app.id, { scores: { [motivation.id]: m, [portfolio.id]: 3 } });
    await publishRankedResults(organizer, event.id);
    await expect(inviteFromWaitlist(organizer, event.id, "PROGRAMMER")).rejects.toThrow(/boş kontenjan yok/);
    expect((await respondToAdmission(event.slug, await accessFor(event.id, first.email), "decline")).status).toBe("DECLINED");
    const results = await Promise.allSettled([inviteFromWaitlist(organizer, event.id, "PROGRAMMER"), inviteFromWaitlist(second, event.id, "PROGRAMMER")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await db.application.findUniqueOrThrow({ where: { id: w1.id }, include: { admission: true } })).admission?.status).toBe("INVITED");
    expect((await db.application.findUniqueOrThrow({ where: { id: w2.id } })).status).toBe("WAITLISTED");

    // Süresi dolan davet: aday onaylayamaz, koltuk boşalır, sıradaki yedek davet edilir.
    await db.admission.updateMany({ where: { applicationId: w1.id }, data: { responseDeadline: new Date(Date.now() - 1000) } });
    const late = await respondToAdmission(event.slug, await accessFor(event.id, w1.email), "confirm");
    expect(late.status).toBe("EXPIRED");
    expect(await db.user.count({ where: { email: w1.email } })).toBe(0);
    await inviteFromWaitlist(organizer, event.id, "PROGRAMMER");
    expect((await db.admission.findUniqueOrThrow({ where: { applicationId: w2.id } })).status).toBe("INVITED");
    await expect(inviteFromWaitlist(organizer, event.id, "PROGRAMMER")).rejects.toThrow(/boş kontenjan yok/);
  });

  it("zamanlanmış iş süresi dolan davetleri bir kez geçersiz kılar ve bildirir", async () => {
    const { event, faculty, organizer } = await setup({ programmerQuota: 1, designerQuota: 0 });
    const a = await apply(event.id, faculty.id);
    await db.application.update({ where: { id: a.id }, data: { version: 1 } });
    await publishApplicationResult(organizer, event.id, a.id, { status: "ACCEPTED", message: "Kabul edildin.", version: 1 });
    expect(await expireOverdueAdmissions()).toBe(0);
    const later = new Date(Date.now() + 49 * 3_600_000);
    expect(await expireOverdueAdmissions(later)).toBe(1);
    expect(await expireOverdueAdmissions(later)).toBe(0);
    expect((await db.admission.findFirstOrThrow()).status).toBe("EXPIRED");
    expect(await db.emailOutbox.count({ where: { dedupeKey: { startsWith: "admission-expired:" } } })).toBe(1);
  });

  it("önceki etkinlikte kabul edilmeyen aday için öncelik puanı ve sınıf önceliği uygulanır", async () => {
    const { event, faculty, organizer, motivation, portfolio } = await setup();
    const older = await createTestEvent({ publishStatus: "ARCHIVED", phase: "COMPLETED" });
    await apply(older.id, faculty.id, { studentNumber: "202799999", createdAt: new Date(Date.now() - 365 * 86_400_000) }).then((p) => db.application.update({ where: { id: p.id }, data: { status: "REJECTED", resultPublishedAt: new Date(Date.now() - 300 * 86_400_000) } }));
    const returning = await apply(event.id, faculty.id, { studentNumber: "202799999", grade: 4 });
    const secondYear = await apply(event.id, faculty.id, { grade: 2 });
    await saveAdmissionRules(organizer, event.id, { priorityGrades: [2, 3], gradePriorityBonus: 4, previouslyNotAcceptedBonus: 7, invitationResponseHours: 24 });
    await expect(saveAdmissionRules(organizer, event.id, { priorityGrades: [], gradePriorityBonus: 99, previouslyNotAcceptedBonus: 0, invitationResponseHours: 24 })).rejects.toThrow();
    for (const app of [returning, secondYear]) await saveReview(organizer, event.id, app.id, { scores: { [motivation.id]: 5, [portfolio.id]: 2 } });
    const rows = (await loadRanking(db, event.id, new Date())).categories[0].rows;
    expect(rows.find((r) => r.id === returning.id)).toMatchObject({ previouslyNotAccepted: true, score: { bonus: 7 } });
    expect(rows.find((r) => r.id === secondYear.id)).toMatchObject({ previouslyNotAccepted: false, score: { bonus: 4 } });
    expect(rows[0].id).toBe(returning.id);
  });

  it("sonuçlar açıklanmadan katılım onayı aşamasına geçilemez", async () => {
    const { event, faculty, organizer } = await setup();
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const a = await apply(event.id, faculty.id);
    await expect(changePhase(admin, event.id, "PARTICIPATION_CONFIRMATION")).rejects.toThrow(/Sonucu açıklanmamış/);
    await db.application.update({ where: { id: a.id }, data: { version: 1 } });
    await publishApplicationResult(organizer, event.id, a.id, { status: "REJECTED", message: "Kabul edilmedin.", version: 1 });
    await changePhase(admin, event.id, "PARTICIPATION_CONFIRMATION");
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).phase).toBe("PARTICIPATION_CONFIRMATION");
  });
});
