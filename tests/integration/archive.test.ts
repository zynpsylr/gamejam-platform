import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { changePublishStatus } from "@/modules/events/service";
import { getArchiveReadiness, getPublicEventArchive } from "@/modules/events/queries";
import { createSession, setManualAttendance } from "@/modules/attendance/service";
import { setInstructorRate, updatePaymentStatus } from "@/modules/payments/service";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;

async function setup() {
  const now = Date.now();
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "COMPLETED", startsAt: new Date(now - 20 * 24 * H), endsAt: new Date(now - 24 * H), teamsPublishedAt: new Date(now - 10 * 24 * H) });
  const [organizer, instructor, participant] = await Promise.all([createActor(), createActor({ name: "Gizli Eğitmen" }), createActor({ name: "Gizli Katılımcı" })]);
  await db.eventMembership.createMany({ data: [{ eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: instructor.id, role: "INSTRUCTOR" }, { eventId: event.id, userId: participant.id, role: "PARTICIPANT" }] });
  const training = await db.training.create({ data: { eventId: event.id, title: "Godot", startsAt: new Date(now - 15 * 24 * H), endsAt: new Date(now - 15 * 24 * H + 90 * 60_000), status: "COMPLETED", instructors: { create: [{ userId: instructor.id, role: "INSTRUCTOR" }] } } });
  const approval = await db.trainingDurationApproval.create({ data: { trainingId: training.id, instructorId: instructor.id, reportedMinutes: 90, status: "APPROVED", approvedMinutes: 90 } });
  const payment = await db.instructorPayment.create({ data: { eventId: event.id, userId: instructor.id, trainingId: training.id, approvalId: approval.id, minutes: 90, hourlyRate: "600", amount: "900" } });
  const team = await db.team.create({ data: { eventId: event.id, number: 1, name: "Fırtına", members: { create: [{ eventId: event.id, userId: participant.id, category: "DESIGNER" }] } } });
  const game = await db.game.create({ data: { eventId: event.id, teamId: team.id, title: "Fırtına Oyunu" } });
  const v = await db.gameVersion.create({ data: { gameId: game.id, number: 1, entryPath: "index.html", fileCount: 1, totalBytes: 1, archiveBytes: 1, checksum: "x" } });
  await db.game.update({ where: { id: game.id }, data: { finalVersionId: v.id, submittedAt: new Date(), publishStatus: "APPROVED", publishedAt: new Date() } });
  return { event, organizer, instructor, participant, training, payment };
}

describe("etkinlik arşivi", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("bekleyen hakediş arşivlemeyi engeller; tamamlanınca arşivlenir ve eğitim/yoklama/hakediş kayıtları salt okunur olur", async () => {
    const { event, organizer, instructor, training, payment } = await setup();
    const readiness = await getArchiveReadiness(organizer, event.id);
    expect(readiness.find((c) => c.key === "payments")).toMatchObject({ count: 1, blocking: true });
    await expect(getArchiveReadiness(instructor, event.id)).rejects.toThrow(/bulunamadı/);
    await expect(changePublishStatus(organizer, event.id, "ARCHIVED")).rejects.toThrow(/Ödenmemiş.*\(1\)/);
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).publishStatus).toBe("PUBLISHED");

    await updatePaymentStatus(organizer, payment.id, { status: "APPROVED" });
    await updatePaymentStatus(organizer, payment.id, { status: "PAID" });
    await changePublishStatus(organizer, event.id, "ARCHIVED");
    const archived = await db.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(archived.publishStatus).toBe("ARCHIVED");
    expect(archived.archivedAt).not.toBeNull();

    await expect(setInstructorRate(organizer, event.id, { userId: instructor.id, hourlyRate: "700" })).rejects.toThrow(/Arşiv/);
    await expect(createSession(instructor, training.id, { title: "Geç yoklama", startsAt: new Date().toISOString() })).rejects.toThrow(/Arşiv/);
    const session = await db.attendanceSession.create({ data: { trainingId: training.id, title: "Eski", startsAt: training.startsAt, createdById: instructor.id } });
    await expect(setManualAttendance(instructor, session.id, { userId: organizer.id, status: "PRESENT" })).rejects.toThrow(/Arşiv/);
  });

  it("genel arşiv özeti toplu sayıları ve takımları verir, kişi adı içermez", async () => {
    const { event } = await setup();
    const archive = await getPublicEventArchive(event.id);
    expect(archive?.stats).toMatchObject({ participants: 1, teams: 1, trainings: 1, trainingHours: 1.5, submitted: 1 });
    expect(archive?.teams).toEqual([{ id: expect.any(String), number: 1, name: "Fırtına", members: 1, game: { id: expect.any(String), title: "Fırtına Oyunu" } }]);
    expect(JSON.stringify(archive)).not.toContain("Gizli");
    await db.event.update({ where: { id: event.id }, data: { publishStatus: "DRAFT" } });
    expect(await getPublicEventArchive(event.id)).toBeNull();
  });
});
