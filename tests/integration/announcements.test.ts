import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { archiveAnnouncement, markAllNotificationsRead, markNotificationRead, publishAnnouncementNow, publishDueAnnouncements, resetEmailTemplate, saveAnnouncement, saveEmailTemplate, sendScheduledReminders } from "@/modules/announcements/service";
import { getMyInbox, getPublicAnnouncements } from "@/modules/announcements/queries";
import { enqueueEmail, enqueueTemplatedEmail, splitLink } from "@/modules/notifications/service";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;

async function setup() {
  const now = Date.now();
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "COMPETITION", applicationOpensAt: new Date(now - 40 * 24 * H), applicationClosesAt: new Date(now - 30 * 24 * H), startsAt: new Date(now - 10 * 24 * H), endsAt: new Date(now + 10 * 24 * H) });
  const [admin, organizer, participant, instructor, jury, outsider] = await Promise.all([createActor({ globalRoles: ["SYSTEM_ADMIN"] }), ...Array.from({ length: 5 }, () => createActor())]);
  await db.eventMembership.createMany({ data: [
    { eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: participant.id, role: "PARTICIPANT" },
    { eventId: event.id, userId: instructor.id, role: "INSTRUCTOR" }, { eventId: event.id, userId: jury.id, role: "JURY" },
  ] });
  return { event, admin, organizer, participant, instructor, jury, outsider };
}

describe("duyurular ve bildirimler", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("hedef kitleye göre yayın: katılımcı duyurusu eğitmene ve dışarıdakine gitmez; e-postalı duyuru tek bildirim üretir", async () => {
    const { event, organizer, participant, instructor, outsider } = await setup();
    await expect(saveAnnouncement(participant, event.id, null, { title: "Deneme", body: "Yetkisiz kullanıcı duyurusu", audience: "PARTICIPANTS" })).rejects.toThrow(/bulunamadı/);
    const a = await saveAnnouncement(organizer, event.id, null, { title: "Yarın erken", body: "Yarın 09:00'da salon açılıyor.", audience: "PARTICIPANTS", sendEmail: true });
    expect(a?.status).toBe("DRAFT");
    expect(await db.notification.count()).toBe(0);
    await publishAnnouncementNow(organizer, a!.id);
    await expect(publishAnnouncementNow(organizer, a!.id)).rejects.toThrow(/zaten/);
    expect(await db.notification.count({ where: { userId: participant.id } })).toBe(1);
    expect(await db.notification.count({ where: { userId: { in: [instructor.id, outsider.id, organizer.id] } } })).toBe(0);
    expect(await db.emailOutbox.count({ where: { dedupeKey: { startsWith: "announcement:" } } })).toBe(1);
    const inbox = await getMyInbox(participant);
    expect(inbox.unread).toBe(1);
    expect(inbox.announcements.map((x) => x.title)).toEqual(["Yarın erken"]);
    expect((await getMyInbox(instructor)).announcements).toHaveLength(0);
    expect(await getPublicAnnouncements(event.id)).toHaveLength(0);
    await markNotificationRead(instructor, inbox.notifications[0].id);
    expect((await getMyInbox(participant)).unread).toBe(1);
    await markAllNotificationsRead(participant);
    expect((await getMyInbox(participant)).unread).toBe(0);
    await archiveAnnouncement(organizer, a!.id);
    expect((await getMyInbox(participant)).announcements).toHaveLength(0);
  });

  it("zamanlanmış duyuru vakti gelince tek kez yayınlanır; geçmiş zamanlama reddedilir", async () => {
    const { event, organizer, participant, jury } = await setup();
    await expect(saveAnnouncement(organizer, event.id, null, { title: "Geçmiş", body: "Geçmiş tarihli duyuru", audience: "PUBLIC", publishAt: toLocalDateTimeInput(new Date(Date.now() - H)) })).rejects.toThrow(/ileri/);
    const a = await saveAnnouncement(organizer, event.id, null, { title: "Tema saati", body: "Tema 18:00'de açıklanıyor.", audience: "PUBLIC", publishAt: toLocalDateTimeInput(new Date(Date.now() + H)) });
    expect(a?.status).toBe("SCHEDULED");
    expect(await publishDueAnnouncements()).toBe(0);
    const later = new Date(Date.now() + 2 * H);
    const [first, second] = await Promise.all([publishDueAnnouncements(later), publishDueAnnouncements(later)]);
    expect(first + second).toBe(1);
    expect(await db.notification.count({ where: { userId: { in: [participant.id, jury.id, organizer.id] } } })).toBe(3);
    expect((await getPublicAnnouncements(event.id)).map((x) => x.title)).toEqual(["Tema saati"]);
  });

  it("otomatik e-postalar kayıtlı kullanıcıya bildirim olarak da düşer; tek kullanımlık bağlantılar düşmez; şablon özelleştirilir", async () => {
    const { admin, organizer, participant } = await setup();
    await db.$transaction((tx) => enqueueEmail(tx, { dedupeKey: "t1", to: participant.email, subject: "Konu", text: "Merhaba\n\nAyrıntılar: http://localhost:3100/team/abc" }));
    await db.$transaction((tx) => enqueueEmail(tx, { dedupeKey: "t2", to: participant.email, subject: "Doğrula", text: "http://localhost:3100/verify?token=x", inApp: false }));
    await db.$transaction((tx) => enqueueEmail(tx, { dedupeKey: "t3", to: "kayitsiz@example.test", subject: "Konu", text: "Metin" }));
    const rows = await db.notification.findMany({ where: { userId: participant.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ title: "Konu", link: "/team/abc", body: "Merhaba" });
    expect(splitLink("Bkz https://evil.example/x").link).toBeNull();
    await expect(saveEmailTemplate(organizer, { key: "results-published", subject: "X sonuç", body: "Metin metin metin" })).rejects.toThrow();
    await expect(saveEmailTemplate(admin, { key: "results-published", subject: "{{etkinlik}} bitti", body: "{{sifre}} gizli bilgi" })).rejects.toThrow(/sifre/);
    await saveEmailTemplate(admin, { key: "results-published", subject: "{{etkinlik}} kazananları", body: "Sonuçlar: {{baglanti}}" });
    await db.$transaction((tx) => enqueueTemplatedEmail(tx, "results-published", { dedupeKey: "t4", to: participant.email, vars: { etkinlik: "Kış Jam", baglanti: "http://localhost:3000/events/x" } }));
    expect(await db.emailOutbox.findUnique({ where: { dedupeKey: "t4" } })).toMatchObject({ subject: "Kış Jam kazananları", text: "Sonuçlar: http://localhost:3000/events/x" });
    await resetEmailTemplate(admin, "results-published");
    expect(await db.emailTemplate.count()).toBe(0);
  });

  it("hatırlatmalar: teslim etmemiş takıma ve bekleyen değerlendirmesi olan jüriye bir kez", async () => {
    const { event, participant, jury } = await setup();
    const now = Date.now();
    await db.event.update({ where: { id: event.id }, data: { competitionStartsAt: new Date(now - 40 * H), competitionEndsAt: new Date(now + 10 * H), submissionDeadline: new Date(now + 10 * H) } });
    await db.team.create({ data: { eventId: event.id, number: 1, name: "T1", members: { create: [{ eventId: event.id, userId: participant.id, category: "PROGRAMMER" }] } } });
    await sendScheduledReminders();
    await sendScheduledReminders();
    expect(await db.emailOutbox.count({ where: { dedupeKey: { startsWith: "submission-reminder:" } } })).toBe(1);
    const team2 = await db.team.create({ data: { eventId: event.id, number: 2, name: "T2" } });
    const game = await db.game.create({ data: { eventId: event.id, teamId: team2.id, title: "Oyun" } });
    await db.event.update({ where: { id: event.id }, data: { submissionDeadline: new Date(now - 2 * H), competitionEndsAt: new Date(now - 2 * H), juryStartsAt: new Date(now - H), juryEndsAt: new Date(now + 5 * H) } });
    await db.juryAssignment.create({ data: { eventId: event.id, juryId: jury.id, gameId: game.id } });
    await sendScheduledReminders();
    expect(await db.emailOutbox.findFirst({ where: { dedupeKey: { startsWith: "jury-reminder:" } } })).toMatchObject({ to: jury.email });
    expect(await db.notification.count({ where: { userId: jury.id } })).toBe(1);
  });

  it("başvuru, katılım onayı ve eğitim hatırlatmaları yalnızca son 24 saatte ve bir kez gider", async () => {
    const { event, participant, instructor, jury } = await setup();
    const now = Date.now();
    const count = (key: string) => db.emailOutbox.count({ where: { dedupeKey: { startsWith: key } } });
    const faculty = await db.faculty.create({ data: { name: "Mühendislik Fakültesi" } });
    const apply = (n: number, status: "SUBMITTED" | "ACCEPTED") => db.application.create({ data: { eventId: event.id, email: `aday${n}@ogr.balikesir.edu.tr`, fullName: "Aday " + n, studentNumber: "20261000" + n, phone: "5550000000", facultyId: faculty.id, departmentName: "Bilgisayar", grade: 2, gpa: "3.10", category: "PROGRAMMER", status } });
    await apply(1, "SUBMITTED");
    const accepted = await apply(2, "ACCEPTED");
    await db.admission.create({ data: { applicationId: accepted.id, eventId: event.id, responseDeadline: new Date(now + 48 * H) } });
    const training = await db.training.create({ data: { eventId: event.id, title: "Godot", startsAt: new Date(now + 40 * H), endsAt: new Date(now + 42 * H), instructors: { create: { userId: instructor.id, role: "INSTRUCTOR" } } } });
    await sendScheduledReminders();
    expect([await count("application-reminder:"), await count("admission-reminder:"), await count("training-reminder:")]).toEqual([0, 0, 0]);

    await db.event.update({ where: { id: event.id }, data: { phase: "APPLICATION", applicationClosesAt: new Date(now + 5 * H), startsAt: new Date(now + 20 * H) } });
    await db.admission.updateMany({ data: { responseDeadline: new Date(now + 3 * H) } });
    await db.training.update({ where: { id: training.id }, data: { startsAt: new Date(now + 4 * H), endsAt: new Date(now + 6 * H) } });
    await sendScheduledReminders();
    await sendScheduledReminders();
    expect([await count("application-reminder:"), await count("admission-reminder:"), await count("training-reminder:")]).toEqual([1, 1, 2]);
    const recipients = (await db.emailOutbox.findMany({ where: { dedupeKey: { startsWith: "training-reminder:" } } })).map((m) => m.to).sort();
    expect(recipients).toEqual([participant.email, instructor.email].sort());
    expect(recipients).not.toContain(jury.email);
  });
});
