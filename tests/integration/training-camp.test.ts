import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { addMaterial, answerQuestion, askQuestion, cancelTraining, completeTraining, createTraining, saveFeedback, updateTraining } from "@/modules/trainings/service";
import { getTrainingDetail, listMyTrainings } from "@/modules/trainings/queries";
import { checkIn, closeQr, createSession, openQr, sendAttendanceWarnings, setManualAttendance } from "@/modules/attendance/service";
import { getEventAttendanceReport, getMyAttendance } from "@/modules/attendance/queries";
import { reportDuration, reviewDuration, setInstructorRate, updatePaymentStatus } from "@/modules/payments/service";
import { getEventPayments, getMyPayments } from "@/modules/payments/queries";
import { updateOwnProfile } from "@/modules/users/service";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { addMembership, createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;
const local = (d: Date) => toLocalDateTimeInput(d);

async function setup() {
  const now = Date.now();
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "TRAINING", applicationOpensAt: new Date(now - 40 * 24 * H), applicationClosesAt: new Date(now - 30 * 24 * H), startsAt: new Date(now - 10 * 24 * H), endsAt: new Date(now + 10 * 24 * H) });
  const [organizer, instructor, assistant, participant, other, outsider] = await Promise.all([createActor(), createActor(), createActor(), createActor(), createActor(), createActor()]);
  await addMembership(event.id, organizer.id, "ORGANIZER");
  await addMembership(event.id, instructor.id, "INSTRUCTOR");
  await addMembership(event.id, assistant.id, "ASSISTANT_INSTRUCTOR");
  await addMembership(event.id, participant.id, "PARTICIPANT");
  await addMembership(event.id, other.id, "PARTICIPANT");
  const base = { title: "Godot'a giriş", description: "Temel sahne yapısı", location: "Lab 1", instructors: [{ userId: instructor.id, role: "INSTRUCTOR" }, { userId: assistant.id, role: "ASSISTANT_INSTRUCTOR" }] };
  const training = await createTraining(organizer, event.id, { ...base, startsAt: local(new Date(now - 3 * H)), endsAt: local(new Date(now - H)) });
  return { event, organizer, instructor, assistant, participant, other, outsider, training, base, now };
}

describe("eğitim kampı", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("eğitimi yalnızca organizatör oluşturur; eğitmen etkinlik ekibinden olmalı; tarihler doğrulanır", async () => {
    const { event, instructor, outsider, organizer, base, now, participant } = await setup();
    const dates = { startsAt: local(new Date(now + 24 * H)), endsAt: local(new Date(now + 26 * H)) };
    await expect(createTraining(instructor, event.id, { ...base, ...dates })).rejects.toThrow();
    await expect(createTraining(organizer, event.id, { ...base, ...dates, instructors: [{ userId: outsider.id, role: "INSTRUCTOR" }] })).rejects.toThrow(/Eğitim bilgilerini/);
    await expect(createTraining(organizer, event.id, { ...base, ...dates, instructors: [{ userId: participant.id, role: "INSTRUCTOR" }] })).rejects.toThrow();
    await expect(createTraining(organizer, event.id, { ...base, startsAt: dates.endsAt, endsAt: dates.startsAt })).rejects.toThrow();
    await expect(createTraining(organizer, event.id, { ...base, startsAt: local(new Date(now + 9 * 24 * H)), endsAt: local(new Date(now + 12 * 24 * H)) })).rejects.toThrow();
    const created = await createTraining(organizer, event.id, { ...base, ...dates });
    expect(await db.trainingInstructor.count({ where: { trainingId: created.id } })).toBe(2);
  });

  it("program değişikliğini ve iptali katılımcılara ve eğitmenlere bildirir; sürüm çakışmasını reddeder", async () => {
    const { event, organizer, base, now, participant } = await setup();
    const t = await createTraining(organizer, event.id, { ...base, startsAt: local(new Date(now + 24 * H)), endsAt: local(new Date(now + 26 * H)) });
    const before = await db.emailOutbox.count();
    await updateTraining(organizer, t.id, { ...base, startsAt: local(new Date(now + 48 * H)), endsAt: local(new Date(now + 50 * H)), version: 1 });
    expect(await db.emailOutbox.count()).toBe(before + 4);
    expect(await db.emailOutbox.count({ where: { to: participant.email, subject: { contains: "Program değişikliği" } } })).toBe(1);
    await expect(updateTraining(organizer, t.id, { ...base, startsAt: local(new Date(now + 48 * H)), endsAt: local(new Date(now + 50 * H)), version: 1 })).rejects.toThrow(/başka biri/);
    await updateTraining(organizer, t.id, { ...base, title: "Yeni başlık", startsAt: local(new Date(now + 48 * H)), endsAt: local(new Date(now + 50 * H)), version: 2 });
    expect(await db.emailOutbox.count()).toBe(before + 4);
    await expect(cancelTraining(organizer, t.id, "")).rejects.toThrow();
    await cancelTraining(organizer, t.id, "Eğitmen rahatsızlandı");
    expect(await db.emailOutbox.count({ where: { subject: { contains: "İptal" } } })).toBe(4);
    expect(await db.auditLog.count({ where: { action: { startsWith: "training." }, entityId: t.id } })).toBe(4);
  });

  it("erişimi rol ve atamaya göre sınırlar; dışarıdan kişi eğitimi göremez", async () => {
    const { event, training, outsider, participant, instructor, organizer } = await setup();
    await expect(getTrainingDetail(outsider, training.id)).rejects.toThrow(/bulunamadı/);
    expect((await getTrainingDetail(participant, training.id)).access).toMatchObject({ isParticipant: true, isInstructor: false, isOrganizer: false });
    expect((await getTrainingDetail(instructor, training.id)).access.isInstructor).toBe(true);
    expect(await listMyTrainings(participant)).toHaveLength(1);
    expect(await listMyTrainings(outsider)).toHaveLength(0);
    // Jüri eğitimi açamaz; açamayacağı eğitim listesinde ve panelinde bağlantı olarak da görünmemeli (404 veren bağlantı).
    await addMembership(event.id, outsider.id, "JURY");
    await expect(getTrainingDetail(outsider, training.id)).rejects.toThrow(/bulunamadı/);
    expect(await listMyTrainings(outsider)).toHaveLength(0);
    await expect(addMaterial(participant, training.id, { title: "Slayt", url: "https://example.com/a.pdf" })).rejects.toThrow();
    await expect(addMaterial(instructor, training.id, { title: "Slayt", url: "http://example.com/a.pdf" })).rejects.toThrow();
    await addMaterial(instructor, training.id, { title: "Slayt", url: "https://example.com/a.pdf" });
    const q = await askQuestion(participant, training.id, { body: "Sinyaller nasıl bağlanır?" });
    await expect(answerQuestion(participant, q.id, { body: "Bilmiyorum" })).rejects.toThrow();
    await answerQuestion(instructor, q.id, { body: "Düğümün Sinyaller sekmesinden." });
    const detail = await getTrainingDetail(participant, training.id);
    expect(detail.training.materials).toHaveLength(1);
    expect(detail.training.questions[0].answers).toHaveLength(1);
    expect(detail.feedback).toBeNull();
    await saveFeedback(participant, training.id, { rating: 5, comment: "Çok iyi" });
    await saveFeedback(participant, training.id, { rating: 4, comment: "" });
    await expect(saveFeedback(instructor, training.id, { rating: 5 })).rejects.toThrow();
    expect((await getTrainingDetail(organizer, training.id)).feedback).toEqual([expect.objectContaining({ rating: 4, comment: null })]);
  });

  it("QR yoklama: süreli kod, geç kalma, mükerrer ve süresi dolmuş kod engeli, yalnızca katılımcı", async () => {
    const { training, instructor, participant, other, outsider, assistant, now } = await setup();
    const session = await createSession(instructor, training.id, { title: "Sabah", startsAt: local(new Date(now - 3 * H)) });
    await expect(openQr(participant, session.id, { minutes: 5 })).rejects.toThrow();
    const qr = await openQr(assistant, session.id, { minutes: 5 });
    expect(qr.svg).toContain("<svg");
    const token = new URL(qr.url).searchParams.get("t")!;
    expect((await db.attendanceSession.findUniqueOrThrow({ where: { id: session.id } })).qrTokenHash).not.toBe(token);
    await expect(checkIn(outsider, token)).rejects.toThrow(/katılımcısı değilsin/);
    expect((await checkIn(participant, token)).status).toBe("LATE");
    await expect(checkIn(participant, token)).rejects.toThrow(/zaten alındı/);
    await expect(checkIn(other, token, new Date(Date.now() + 6 * 60_000))).rejects.toThrow(/süresi dolmuş/);
    await closeQr(instructor, session.id);
    await expect(checkIn(other, token)).rejects.toThrow(/süresi dolmuş/);
    const record = await db.attendance.findFirstOrThrow({ where: { userId: participant.id }, include: { history: true } });
    expect(record).toMatchObject({ status: "LATE", method: "QR" });
    expect(record.history).toHaveLength(1);
  });

  it("manuel yoklama düzeltmesi gerekçe ister, geçmişi korur ve devam oranını hesaplar", async () => {
    const { event, training, instructor, organizer, participant, other, now } = await setup();
    const s1 = await createSession(instructor, training.id, { title: "Oturum 1", startsAt: local(new Date(now - 3 * H)) });
    const s2 = await createSession(instructor, training.id, { title: "Oturum 2", startsAt: local(new Date(now - 2 * H)) });
    await createSession(instructor, training.id, { title: "Gelecek", startsAt: local(new Date(now + 2 * H)) });
    await setManualAttendance(instructor, s1.id, { userId: participant.id, status: "PRESENT" });
    await setManualAttendance(instructor, s2.id, { userId: participant.id, status: "ABSENT" });
    await expect(setManualAttendance(instructor, s2.id, { userId: participant.id, status: "EXCUSED", reason: "" })).rejects.toThrow(/gerekçe/);
    await setManualAttendance(organizer, s2.id, { userId: participant.id, status: "EXCUSED", reason: "Sağlık raporu" });
    await expect(setManualAttendance(instructor, s1.id, { userId: instructor.id, status: "PRESENT" })).rejects.toThrow(/Katılımcı/);
    const attendance = await db.attendance.findFirstOrThrow({ where: { sessionId: s2.id, userId: participant.id }, include: { history: { orderBy: { createdAt: "asc" } } } });
    expect(attendance.history.map((h) => [h.fromStatus, h.toStatus])).toEqual([[null, "ABSENT"], ["ABSENT", "EXCUSED"]]);
    const report = await getEventAttendanceReport(organizer, event.id);
    expect(report.heldCount).toBe(2);
    const p = report.rows.find((r) => r.id === participant.id)!;
    const o = report.rows.find((r) => r.id === other.id)!;
    expect(p.summary.rate).toBe(100);
    expect(o).toMatchObject({ summary: { rate: 0, absent: 2 }, warning: true });
    await expect(getEventAttendanceReport(instructor, event.id)).rejects.toThrow();
    expect((await getMyAttendance(other))[0].warning).toBe(true);
  });

  it("hakediş: süre onayında ücret dondurulur, sonraki ücret değişikliği onaylı tutarı etkilemez; eğitmen yalnızca kendini görür", async () => {
    const { event, training, organizer, instructor, assistant, participant } = await setup();
    await expect(reportDuration(instructor, training.id, { minutes: 120 })).rejects.toThrow(/tamamlandı/);
    await expect(completeTraining(participant, training.id)).rejects.toThrow();
    await completeTraining(instructor, training.id);
    await expect(reportDuration(participant, training.id, { minutes: 120 })).rejects.toThrow();
    await reportDuration(instructor, training.id, { minutes: 120, note: "Uygulama uzadı" });
    await reportDuration(assistant, training.id, { minutes: 90 });
    const [approval] = await db.trainingDurationApproval.findMany({ where: { instructorId: instructor.id } });
    await expect(reviewDuration(organizer, approval.id, { decision: "APPROVE", approvedMinutes: 110 })).rejects.toThrow(/ücret tanımlayın/);
    expect((await db.trainingDurationApproval.findUniqueOrThrow({ where: { id: approval.id } })).status).toBe("REPORTED");
    await expect(setInstructorRate(instructor, event.id, { userId: instructor.id, hourlyRate: "9999" })).rejects.toThrow();
    await expect(setInstructorRate(organizer, event.id, { userId: participant.id, hourlyRate: "100" })).rejects.toThrow();
    await setInstructorRate(organizer, event.id, { userId: instructor.id, hourlyRate: "750,00" });
    await setInstructorRate(organizer, event.id, { userId: assistant.id, hourlyRate: "400" });
    const payment = await reviewDuration(organizer, approval.id, { decision: "APPROVE", approvedMinutes: 110 });
    expect(payment).toMatchObject({ minutes: 110 });
    expect(payment!.amount.toFixed(2)).toBe("1375.00");
    await expect(reviewDuration(organizer, approval.id, { decision: "REJECT", note: "Tekrar" })).rejects.toThrow(/zaten/);
    await expect(reportDuration(instructor, training.id, { minutes: 200 })).rejects.toThrow(/Onaylanmış/);
    await setInstructorRate(organizer, event.id, { userId: instructor.id, hourlyRate: "2000" });
    expect((await db.instructorPayment.findUniqueOrThrow({ where: { id: payment!.id } })).amount.toFixed(2)).toBe("1375.00");
    const mine = await getMyPayments(instructor);
    expect(mine.payments).toHaveLength(1);
    expect(mine.approvals.every((a) => a.training.id === training.id)).toBe(true);
    expect((await getMyPayments(assistant)).payments).toHaveLength(0);
    await expect(getEventPayments(instructor, event.id)).rejects.toThrow();
    await expect(updatePaymentStatus(instructor, payment!.id, { status: "PAID" })).rejects.toThrow();
    await expect(updatePaymentStatus(organizer, payment!.id, { status: "CANCELLED", note: "" })).rejects.toThrow();
    await expect(updatePaymentStatus(organizer, payment!.id, { status: "PAID" })).rejects.toThrow(/onaylanmış/);
    await updatePaymentStatus(organizer, payment!.id, { status: "APPROVED" });
    expect((await getEventPayments(organizer, event.id)).totals).toMatchObject({ approved: "1375.00", unpaid: "1375.00", pending: "0.00" });
    await updatePaymentStatus(organizer, payment!.id, { status: "PAID" });
    await expect(updatePaymentStatus(organizer, payment!.id, { status: "PAID" })).rejects.toThrow(/onaylanmış/);
    await expect(updatePaymentStatus(organizer, payment!.id, { status: "CANCELLED", note: "Geç iptal denemesi" })).rejects.toThrow(/ödenmemiş/i);
    expect((await db.instructorPayment.findUniqueOrThrow({ where: { id: payment!.id } })).paidAt).not.toBeNull();
    const [assistantApproval] = await db.trainingDurationApproval.findMany({ where: { instructorId: assistant.id } });
    await reviewDuration(organizer, assistantApproval.id, { decision: "REJECT", note: "Süre program dışı" });
    await reportDuration(assistant, training.id, { minutes: 60 });
    expect((await db.trainingDurationApproval.findUniqueOrThrow({ where: { id: assistantApproval.id } })).status).toBe("REPORTED");
  });

  it("aynı anda iki onay tek hakediş oluşturur", async () => {
    const { event, training, organizer, instructor } = await setup();
    await completeTraining(instructor, training.id);
    await reportDuration(instructor, training.id, { minutes: 60 });
    await setInstructorRate(organizer, event.id, { userId: instructor.id, hourlyRate: "500" });
    const [approval] = await db.trainingDurationApproval.findMany();
    const results = await Promise.allSettled([reviewDuration(organizer, approval.id, { decision: "APPROVE", approvedMinutes: 60 }), reviewDuration(organizer, approval.id, { decision: "APPROVE", approvedMinutes: 60 })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.instructorPayment.count()).toBe(1);
  });

  it("iptal edilen hakediş süre onayını yeniden açar; yeniden onay yeni kayıt oluşturur, toplamlar iptali saymaz", async () => {
    const { event, training, organizer, instructor } = await setup();
    await completeTraining(instructor, training.id);
    await reportDuration(instructor, training.id, { minutes: 120 });
    await setInstructorRate(organizer, event.id, { userId: instructor.id, hourlyRate: "600" });
    const [approval] = await db.trainingDurationApproval.findMany();
    const first = await reviewDuration(organizer, approval.id, { decision: "APPROVE", approvedMinutes: 120 });
    await updatePaymentStatus(organizer, first!.id, { status: "CANCELLED", note: "Süre hatalı girildi" });
    expect((await db.trainingDurationApproval.findUniqueOrThrow({ where: { id: approval.id } })).status).toBe("REJECTED");
    await reportDuration(instructor, training.id, { minutes: 90 });
    const second = await reviewDuration(organizer, approval.id, { decision: "APPROVE", approvedMinutes: 90 });
    expect(second!.amount.toFixed(2)).toBe("900.00");
    const report = await getEventPayments(organizer, event.id);
    expect(report.payments).toHaveLength(2);
    expect(report.totals.cost).toBe("900.00");
    expect(report.byInstructor).toEqual([expect.objectContaining({ id: instructor.id, minutes: 90, amount: "900.00" })]);
    expect(await db.auditLog.count({ where: { action: { startsWith: "payment." } } })).toBeGreaterThanOrEqual(6);
  });

  it("devam uyarısı yalnızca koşulu sağlamayanlara gider ve aynı gün tekrarlanmaz", async () => {
    const { event, training, instructor, organizer, participant, other, now } = await setup();
    const s1 = await createSession(instructor, training.id, { title: "Oturum 1", startsAt: local(new Date(now - 3 * H)) });
    await setManualAttendance(instructor, s1.id, { userId: participant.id, status: "PRESENT" });
    await expect(sendAttendanceWarnings(instructor, event.id)).rejects.toThrow();
    expect(await sendAttendanceWarnings(organizer, event.id)).toEqual({ warned: 1 });
    await sendAttendanceWarnings(organizer, event.id);
    expect(await db.emailOutbox.count({ where: { subject: { contains: "Devam durumu" } } })).toBe(1);
    expect(await db.emailOutbox.count({ where: { to: other.email, subject: { contains: "Devam durumu" } } })).toBe(1);
  });

  it("kullanıcı yalnızca kendi profilini günceller; adres biçimleri doğrulanır", async () => {
    const { participant } = await setup();
    await expect(updateOwnProfile(participant, { name: "Yeni Ad", githubUrl: "https://gitlab.com/x" })).rejects.toThrow();
    await updateOwnProfile(participant, { name: "Yeni Ad", phone: "0555 111 22 33", githubUrl: "https://github.com/yeniad", bio: "Piksel sanat" });
    expect(await db.user.findUniqueOrThrow({ where: { id: participant.id } })).toMatchObject({ name: "Yeni Ad", githubUrl: "https://github.com/yeniad", portfolioUrl: null });
  });
});
