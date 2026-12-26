import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { changeMember, finalizeTeams, previewTeams, publishTeams, saveTeamRules, updateTeamProfile } from "@/modules/teams/service";
import { getMyTeams, getTeamAdminPage, getTeamDetail } from "@/modules/teams/queries";
import { addDefaultCreativeFields, saveCreativeField, saveMyCreativeInputs } from "@/modules/creative/service";
import { createEvent } from "@/modules/events/service";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;

async function setup(designers = 2) {
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "TEAM_FORMATION", applicationOpensAt: new Date(Date.now() - 40 * 24 * H), applicationClosesAt: new Date(Date.now() - 30 * 24 * H), startsAt: new Date(Date.now() - 10 * 24 * H), endsAt: new Date(Date.now() + 10 * 24 * H) });
  const organizer = await createActor();
  const instructor = await createActor();
  const outsider = await createActor();
  await db.eventMembership.createMany({ data: [{ eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: instructor.id, role: "INSTRUCTOR" }] });
  const people = [];
  for (let i = 0; i < 4 + designers; i++) {
    const p = await createActor();
    await db.eventMembership.create({ data: { eventId: event.id, userId: p.id, role: "PARTICIPANT", category: i < 4 ? "PROGRAMMER" : "DESIGNER" } });
    people.push(p);
  }
  return { event, organizer, instructor, outsider, people };
}

describe("yaratıcı girdiler ve takımlar", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("varsayılan alanlar eklenir; girdiler türüne göre doğrulanır ve son tarihten sonra değiştirilemez", async () => {
    const { event, organizer, people, outsider } = await setup();
    await expect(addDefaultCreativeFields(people[0], event.id)).rejects.toThrow();
    await addDefaultCreativeFields(organizer, event.id);
    await expect(addDefaultCreativeFields(organizer, event.id)).rejects.toThrow(/zaten/);
    const fields = await db.creativeInputField.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: "asc" } });
    expect(fields.map((f) => f.type)).toEqual(["TEXT", "TEXT", "COLOR", "COLOR", "SENTENCE"]);
    const values = (overrides: Record<number, string> = {}) => ({ values: Object.fromEntries(fields.map((f, i) => [f.id, overrides[i] ?? (f.type === "COLOR" ? "#12ab34" : f.type === "TEXT" ? "Uzay" : "Yerçekimi tersine döner.")])) });
    await expect(saveMyCreativeInputs(outsider, event.id, values())).rejects.toThrow(/bulunamadı/);
    await expect(saveMyCreativeInputs(people[0], event.id, values({ 2: "kırmızı" }))).rejects.toThrow(/#RRGGBB/);
    await expect(saveMyCreativeInputs(people[0], event.id, values({ 0: "" }))).rejects.toThrow(/zorunlu/);
    await saveMyCreativeInputs(people[0], event.id, values());
    expect((await db.creativeInput.findFirstOrThrow({ where: { fieldId: fields[2].id } })).value).toBe("#12AB34");
    await db.event.update({ where: { id: event.id }, data: { creativeInputDeadline: new Date(Date.now() - 1000) } });
    await expect(saveMyCreativeInputs(people[0], event.id, values())).rejects.toThrow(/sona erdi/);
    await db.creativeInput.create({ data: { fieldId: fields[0].id, userId: people[1].id, value: "Zaman" } });
    await expect(saveCreativeField(organizer, event.id, { id: fields[0].id, label: "Kavram", type: "COLOR" })).rejects.toThrow(/türü değiştirilemez/);
  });

  it("kurallara göre ön izleme → kesinleştirme → yayın; yetersiz tasarımcıda takım oluşmaz", async () => {
    const short = await setup(1);
    await saveTeamRules(short.organizer, short.event.id, { teamCount: 2, programmersPerTeam: 2, designersPerTeam: 1 });
    await expect(previewTeams(short.organizer, short.event.id)).rejects.toThrow(/2 tasarımcı gerekiyor, 1 uygun aday var/);
    expect(await db.team.count()).toBe(0);
  });

  it("takımlar kurala uygun kurulur, yayından önce üyelere kapalıdır, girdiler yalnızca takım içinde görünür", async () => {
    const { event, organizer, instructor, outsider, people } = await setup();
    await expect(saveTeamRules(instructor, event.id, { teamCount: 2, programmersPerTeam: 2, designersPerTeam: 1 })).rejects.toThrow();
    await saveTeamRules(organizer, event.id, { teamCount: 2, programmersPerTeam: 2, designersPerTeam: 1 });
    await addDefaultCreativeFields(organizer, event.id);
    const fields = await db.creativeInputField.findMany({ where: { eventId: event.id } });
    for (const p of people) await saveMyCreativeInputs(p, event.id, { values: Object.fromEntries(fields.map((f) => [f.id, f.type === "COLOR" ? "#000000" : f.type === "TEXT" ? "Kavram " + p.name.slice(0, 5) : "Bir cümle burada."])) });

    const first = await previewTeams(organizer, event.id, 11);
    const second = await previewTeams(organizer, event.id, 12);
    expect((await db.teamGeneration.findUniqueOrThrow({ where: { id: first.id } })).status).toBe("DISCARDED");
    await expect(finalizeTeams(organizer, first.id)).rejects.toThrow(/artık geçerli değil/);
    await finalizeTeams(organizer, second.id);
    await expect(previewTeams(organizer, event.id)).rejects.toThrow(/zaten kesinleştirildi/);
    const teams = await db.team.findMany({ include: { members: true }, orderBy: { number: "asc" } });
    expect(teams.map((t) => t.members.map((m) => m.category).sort())).toEqual([["DESIGNER", "PROGRAMMER", "PROGRAMMER"], ["DESIGNER", "PROGRAMMER", "PROGRAMMER"]]);

    const member = people.find((p) => p.id === teams[0].members[0].userId)!;
    await expect(getTeamDetail(member, teams[0].id)).rejects.toThrow(/bulunamadı/);
    expect(await getMyTeams(member)).toEqual([]);
    await publishTeams(organizer, event.id);
    await expect(publishTeams(organizer, event.id)).rejects.toThrow(/zaten/);
    expect(await db.emailOutbox.count({ where: { subject: { contains: "Takımın belli oldu" } } })).toBe(6);

    const detail = await getTeamDetail(member, teams[0].id);
    const teammateIds = new Set(teams[0].members.map((m) => m.userId));
    expect(detail.inputs.length).toBe(15);
    expect(detail.inputs.every((i) => teammateIds.has(i.userId))).toBe(true);
    await expect(getTeamDetail(member, teams[1].id)).rejects.toThrow(/bulunamadı/);
    await expect(getTeamDetail(outsider, teams[0].id)).rejects.toThrow(/bulunamadı/);
    expect((await getTeamDetail(instructor, teams[0].id)).access.isStaff).toBe(true);
    await expect(updateTeamProfile(instructor, teams[0].id, { name: "Eğitmen", version: 1 })).rejects.toThrow();
    await updateTeamProfile(member, teams[0].id, { name: "Piksel Korsanları", githubUrl: "https://github.com/ornek/oyun", version: 1 });
    await expect(updateTeamProfile(member, teams[0].id, { name: "Eski sürüm", version: 1 })).rejects.toThrow(/başka bir üye/);
  });

  it("ayrılan üyenin takım yetkisi hemen biter; geçmiş korunur; aynı kişi iki aktif takımda olamaz", async () => {
    const { event, organizer, people } = await setup();
    await saveTeamRules(organizer, event.id, { teamCount: 2, programmersPerTeam: 2, designersPerTeam: 1 });
    await finalizeTeams(organizer, (await previewTeams(organizer, event.id, 5)).id);
    await publishTeams(organizer, event.id);
    const teams = await db.team.findMany({ include: { members: true }, orderBy: { number: "asc" } });
    const leaving = people.find((p) => p.id === teams[0].members[0].userId)!;
    await expect(changeMember(organizer, event.id, { userId: leaving.id, toTeamId: "", reason: "" })).rejects.toThrow();
    await changeMember(organizer, event.id, { userId: leaving.id, toTeamId: "", reason: "Etkinlikten ayrıldı" });
    await expect(getTeamDetail(leaving, teams[0].id)).rejects.toThrow(/bulunamadı/);
    await expect(updateTeamProfile(leaving, teams[0].id, { name: "Ayrılan", version: 1 })).rejects.toThrow();
    const page = await getTeamAdminPage(organizer, event.id);
    expect(page.teams[0].past).toHaveLength(1);
    expect(page.teams[0].issues.length).toBeGreaterThan(0);
    await changeMember(organizer, event.id, { userId: leaving.id, toTeamId: teams[1].id, reason: "Takım 2'ye katıldı" });
    await expect(changeMember(organizer, event.id, { userId: leaving.id, toTeamId: teams[1].id, reason: "Tekrar ekle" })).rejects.toThrow(/zaten/);
    await expect(db.teamMember.create({ data: { teamId: teams[0].id, eventId: event.id, userId: leaving.id, category: "PROGRAMMER" } })).rejects.toThrow();
    expect(await db.auditLog.count({ where: { action: { startsWith: "team.member_" } } })).toBe(2);
  });

  it("etkinlik kopyalanınca takım kuralları ve girdi alanları gelir, takımlar ve girdiler gelmez", async () => {
    const { event, organizer, people } = await setup();
    await saveTeamRules(organizer, event.id, { teamCount: 2, programmersPerTeam: 2, designersPerTeam: 1 });
    await addDefaultCreativeFields(organizer, event.id);
    const field = await db.creativeInputField.findFirstOrThrow({ where: { eventId: event.id } });
    await db.creativeInput.create({ data: { fieldId: field.id, userId: people[0].id, value: "Gizli" } });
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const copy = await createEvent(admin, { name: "Kopya Etkinlik", year: 2028, slug: "", summary: "", description: "", location: "", copyFromEventId: event.id });
    expect(await db.eventSettings.findUniqueOrThrow({ where: { eventId: copy.id } })).toMatchObject({ teamCount: 2, programmersPerTeam: 2, designersPerTeam: 1 });
    expect(await db.creativeInputField.count({ where: { eventId: copy.id } })).toBe(5);
    expect(await db.creativeInput.count({ where: { field: { eventId: copy.id } } })).toBe(0);
  });
});
