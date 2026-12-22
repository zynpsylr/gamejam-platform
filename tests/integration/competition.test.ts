import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { extendCompetition, notifyRevealedThemes, saveCompetition } from "@/modules/competition/service";
import { getPublicCompetition } from "@/modules/competition/queries";
import { addDevlog, closeSupport, createSupportRequest, hideDevlog, replySupport, saveTask } from "@/modules/workspace/service";
import { getMySupportQueue, getTeamWorkspace } from "@/modules/workspace/queries";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;
const local = (d: Date) => toLocalDateTimeInput(d);

async function setup() {
  const now = Date.now();
  const event = await createTestEvent({
    publishStatus: "PUBLISHED", phase: "COMPETITION", applicationOpensAt: new Date(now - 40 * 24 * H), applicationClosesAt: new Date(now - 30 * 24 * H), startsAt: new Date(now - 10 * 24 * H), endsAt: new Date(now + 10 * 24 * H),
    competitionStartsAt: new Date(now + H), competitionEndsAt: new Date(now + 49 * H), submissionDeadline: new Date(now + 50 * H), juryStartsAt: new Date(now + 72 * H), teamsPublishedAt: new Date(now - H),
  });
  const [organizer, instructor, assistant, a, b, c] = await Promise.all(Array.from({ length: 6 }, () => createActor()));
  await db.eventMembership.createMany({ data: [
    { eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: instructor.id, role: "INSTRUCTOR" }, { eventId: event.id, userId: assistant.id, role: "ASSISTANT_INSTRUCTOR" },
    { eventId: event.id, userId: a.id, role: "PARTICIPANT", category: "PROGRAMMER" }, { eventId: event.id, userId: b.id, role: "PARTICIPANT", category: "DESIGNER" }, { eventId: event.id, userId: c.id, role: "PARTICIPANT", category: "PROGRAMMER" },
  ] });
  const team1 = await db.team.create({ data: { eventId: event.id, number: 1, name: "Takım 1", members: { create: [{ eventId: event.id, userId: a.id, category: "PROGRAMMER" }, { eventId: event.id, userId: b.id, category: "DESIGNER" }] } } });
  const team2 = await db.team.create({ data: { eventId: event.id, number: 2, name: "Takım 2", members: { create: [{ eventId: event.id, userId: c.id, category: "PROGRAMMER" }] } } });
  return { event, organizer, instructor, assistant, a, b, c, team1, team2, now };
}

describe("yarışma ve takım çalışma alanı", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("tema açıklanma anından önce hiçbir katılımcı yanıtına girmez; zamanı gelince tek bildirimle açılır", async () => {
    const { event, organizer, a, team1, now } = await setup();
    await expect(saveCompetition(a, event.id, { theme: "X", version: 0 })).rejects.toThrow();
    await saveCompetition(organizer, event.id, { theme: "Kayıp Işık", themeDescription: "Karanlıkta yol bul.", themeRevealAt: "", rules: "48 saat.", version: 0 });
    await expect(saveCompetition(organizer, event.id, { theme: "Eski", version: 0 })).rejects.toThrow(/başka biri/);
    const hidden = await getTeamWorkspace(a, team1.id);
    expect(hidden.competition).toMatchObject({ theme: null, themeDescription: null, revealed: false });
    expect(JSON.stringify(hidden)).not.toContain("Kayıp Işık");
    expect(JSON.stringify(await getPublicCompetition(event.id))).not.toContain("Kayıp Işık");
    expect((await getTeamWorkspace(organizer, team1.id)).competition.theme).toBe("Kayıp Işık");
    expect(await notifyRevealedThemes()).toBe(0);

    const later = new Date(now + 2 * H);
    expect((await getTeamWorkspace(a, team1.id, later)).competition.theme).toBe("Kayıp Işık");
    expect((await getPublicCompetition(event.id, later))?.themeDescription).toBe("Karanlıkta yol bul.");
    expect(await notifyRevealedThemes(later)).toBe(1);
    expect(await notifyRevealedThemes(later)).toBe(0);
    expect(await db.emailOutbox.count({ where: { subject: { contains: "teması açıklandı" } } })).toBe(5);
  });

  it("süre uzatma yalnızca ileri alınır, jüri başlangıcını aşamaz ve geçmişi saklanır", async () => {
    const { event, organizer, instructor, now } = await setup();
    const ext = (ends: number, deadline: number, reason = "Elektrik kesintisi") => ({ competitionEndsAt: local(new Date(now + ends * H)), submissionDeadline: local(new Date(now + deadline * H)), reason });
    await expect(extendCompetition(instructor, event.id, ext(51, 52))).rejects.toThrow();
    await expect(extendCompetition(organizer, event.id, ext(40, 52))).rejects.toThrow(/ileri/);
    await expect(extendCompetition(organizer, event.id, ext(60, 80))).rejects.toThrow(/jüri/);
    await expect(extendCompetition(organizer, event.id, ext(51, 52, ""))).rejects.toThrow();
    await extendCompetition(organizer, event.id, ext(51, 52));
    const log = await db.auditLog.findFirstOrThrow({ where: { action: "competition.extended" } });
    expect(log.metadata).toMatchObject({ reason: "Elektrik kesintisi", from: { submissionDeadline: new Date(now + 50 * H).toISOString() } });
    expect(await db.emailOutbox.count({ where: { subject: { contains: "uzatıldı" } } })).toBe(3);
  });

  it("görev ve Devlog yalnızca takım üyelerince yazılır; sorumlu takım üyesi olmalı; sürüm çakışması reddedilir", async () => {
    const { a, b, c, instructor, organizer, team1 } = await setup();
    await expect(saveTask(c, team1.id, null, { title: "Menü" })).rejects.toThrow(/bulunamadı/);
    await expect(saveTask(instructor, team1.id, null, { title: "Menü" })).rejects.toThrow(/bulunamadı/);
    await expect(saveTask(a, team1.id, null, { title: "Menü", assigneeId: c.id })).rejects.toThrow(/aktif üyesi/);
    const task = await saveTask(a, team1.id, null, { title: "Ana menü", assigneeId: b.id, dueAt: "2027-01-01T12:00" });
    await saveTask(b, team1.id, task!.id, { title: "Ana menü", assigneeId: b.id, status: "DONE", version: 1 });
    await expect(saveTask(a, team1.id, task!.id, { title: "Ana menü", status: "TODO", version: 1 })).rejects.toThrow(/başka bir üye/);
    const devlog = await addDevlog(a, team1.id, { title: "1. gün", body: "Karakter hareketi tamamlandı.", imageUrl: "https://example.com/a.png" });
    await expect(addDevlog(a, team1.id, { title: "2. gün", body: "Yeni görsel eklendi.", imageUrl: "http://x.com/a.png" })).rejects.toThrow();
    await expect(hideDevlog(a, devlog.id)).rejects.toThrow();
    await hideDevlog(organizer, devlog.id);
    expect((await getTeamWorkspace(b, team1.id)).devlogs).toHaveLength(0);
    expect((await getTeamWorkspace(organizer, team1.id)).devlogs).toHaveLength(1);
    const viewOfInstructor = await getTeamWorkspace(instructor, team1.id);
    expect(viewOfInstructor.canWrite).toBe(false);
    expect(viewOfInstructor.tasks).toHaveLength(1);
  });

  it("destek talebi atanmış eğitmene gider; diğer eğitmen göremez; yanıt ve kapatma kuralları", async () => {
    const { a, c, instructor, assistant, team1 } = await setup();
    await expect(createSupportRequest(a, team1.id, { title: "Fizik", description: "Zıplama çok yüksek oluyor.", instructorId: c.id })).rejects.toThrow(/eğitmeni değil/);
    const assigned = await createSupportRequest(a, team1.id, { title: "Fizik", description: "Zıplama çok yüksek oluyor.", instructorId: assistant.id });
    const open = await createSupportRequest(a, team1.id, { title: "Ses", description: "Müzik döngüsü kesiliyor." });
    expect((await getMySupportQueue(assistant)).map((r) => r.id).sort()).toEqual([assigned.id, open.id].sort());
    expect((await getMySupportQueue(instructor)).map((r) => r.id)).toEqual([open.id]);
    await expect(replySupport(instructor, assigned.id, { body: "Yardım" })).rejects.toThrow(/bulunamadı/);
    await expect(replySupport(c, assigned.id, { body: "Yardım" })).rejects.toThrow(/bulunamadı/);
    await replySupport(assistant, assigned.id, { body: "Yerçekimini artırın." });
    expect((await db.supportRequest.findUniqueOrThrow({ where: { id: assigned.id } })).status).toBe("ANSWERED");
    await replySupport(a, assigned.id, { body: "Teşekkürler, bir sorum daha var." });
    expect((await db.supportRequest.findUniqueOrThrow({ where: { id: assigned.id } })).status).toBe("OPEN");
    await expect(closeSupport(assistant, assigned.id)).rejects.toThrow();
    await closeSupport(a, assigned.id);
    await expect(replySupport(assistant, assigned.id, { body: "Ek" })).rejects.toThrow(/Kapatılmış/);
    expect(await db.emailOutbox.count({ where: { subject: { contains: "destek talebi" } } })).toBe(3);
  });
});
