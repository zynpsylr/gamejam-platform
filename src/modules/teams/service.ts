import "server-only";
import { randomInt } from "node:crypto";
import { db, type DbTx } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { enqueueTemplatedEmail } from "@/modules/notifications/service";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { releaseUpload, storeUpload } from "@/modules/uploads/service";
import { getTeamAccess } from "./access";
import { generateTeams, type Candidate, type GeneratedTeam } from "./generate";
import { memberChangeSchema, teamProfileSchema, teamRulesSchema } from "./schemas";

/** Takıma alınabilecek katılımcılar: etkinlikte PARTICIPANT, kategorisi belli, hesabı aktif. */
export async function eligibleCandidates(tx: DbTx, eventId: string): Promise<Candidate[]> {
  const rows = await tx.eventMembership.findMany({ where: { eventId, role: "PARTICIPANT", category: { not: null }, user: { isActive: true } }, select: { userId: true, category: true } });
  return rows.map((r) => ({ userId: r.userId, category: r.category! }));
}

async function hasTeams(tx: DbTx, eventId: string) {
  return (await tx.team.count({ where: { eventId } })) > 0;
}

export async function saveTeamRules(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = teamRulesSchema.parse(raw);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (await hasTeams(tx, eventId)) throw new ConflictError("Takımlar kesinleştirildikten sonra kurallar değiştirilemez.");
    await tx.eventSettings.upsert({ where: { eventId }, create: { eventId, ...input }, update: input });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "team.rules_updated", entityType: "EventSettings", entityId: eventId, metadata: input });
  });
}

/** Ön izleme: yeni tohumla oluşturur ve saklar; önceki ön izlemeler geçersiz olur. Takımlar henüz oluşturulmaz. */
export async function previewTeams(actor: Actor, eventId: string, seed = randomInt(1, 2 ** 31 - 1)) {
  await requireEventOrganizer(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    if (await hasTeams(tx, eventId)) throw new ConflictError("Bu etkinliğin takımları zaten kesinleştirildi.");
    const rules = { teamCount: event.settings?.teamCount ?? 0, programmersPerTeam: event.settings?.programmersPerTeam ?? 0, designersPerTeam: event.settings?.designersPerTeam ?? 0 };
    const result = generateTeams(await eligibleCandidates(tx, eventId), rules, seed);
    if (!result.ok) throw new ConflictError(result.reason);
    await tx.teamGeneration.updateMany({ where: { eventId, status: "PREVIEW" }, data: { status: "DISCARDED" } });
    const generation = await tx.teamGeneration.create({ data: { eventId, seed, rules, assignment: { teams: result.teams, unassigned: result.unassigned }, createdById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "team.preview_generated", entityType: "TeamGeneration", entityId: generation.id, metadata: { seed, teams: result.teams.length, unassigned: result.unassigned.length } });
    return generation;
  });
}

/** Kesinleştirme: ön izlemedeki atamayı takımlara dönüştürür. Bu arada uygunluğu değişen aday varsa yeniden oluşturma istenir. */
export async function finalizeTeams(actor: Actor, generationId: string) {
  const generation = await db.teamGeneration.findUnique({ where: { id: generationId }, select: { eventId: true } });
  if (!generation) throw new NotFoundError();
  await requireEventOrganizer(actor, generation.eventId);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, generation.eventId);
    const current = await tx.teamGeneration.findUniqueOrThrow({ where: { id: generationId } });
    if (current.status !== "PREVIEW") throw new ConflictError("Bu ön izleme artık geçerli değil. Yeniden oluşturun.");
    if (await hasTeams(tx, current.eventId)) throw new ConflictError("Bu etkinliğin takımları zaten kesinleştirildi.");
    const assignment = current.assignment as { teams: GeneratedTeam[] };
    const eligible = new Map((await eligibleCandidates(tx, current.eventId)).map((c) => [c.userId, c.category]));
    const stale = assignment.teams.flatMap((t) => t.members).some((m) => eligible.get(m.userId) !== m.category);
    if (stale) throw new ConflictError("Ön izlemeden sonra katılımcı listesi değişti. Takımları yeniden oluşturun.");
    for (const t of assignment.teams) {
      await tx.team.create({
        data: { eventId: current.eventId, generationId, number: t.number, name: "Takım " + t.number, members: { create: t.members.map((m) => ({ eventId: current.eventId, userId: m.userId, category: m.category, changedById: actor.id })) } },
      });
    }
    await tx.teamGeneration.update({ where: { id: generationId }, data: { status: "FINALIZED", finalizedAt: new Date() } });
    await writeAudit(tx, { actorId: actor.id, eventId: current.eventId, action: "team.finalized", entityType: "TeamGeneration", entityId: generationId, metadata: { teams: assignment.teams.length } });
    return assignment.teams.length;
  });
}

/** Yayın: takımlar ve takım içi yaratıcı girdiler katılımcılara açılır, üyelere e-posta gider. */
export async function publishTeams(actor: Actor, eventId: string, now = new Date()) {
  await requireEventOrganizer(actor, eventId);
  await db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    if (event.teamsPublishedAt) throw new ConflictError("Takımlar zaten yayınlandı.");
    if (!(await hasTeams(tx, eventId))) throw new ConflictError("Önce takımları oluşturup kesinleştirin.");
    await tx.event.update({ where: { id: eventId }, data: { teamsPublishedAt: now } });
    const members = await tx.teamMember.findMany({ where: { eventId, leftAt: null }, select: { team: { select: { id: true, name: true } }, user: { select: { email: true, name: true } } } });
    for (const m of members) {
      await enqueueTemplatedEmail(tx, "teams-published", { dedupeKey: `team-published:${m.team.id}:${m.user.email}`, to: m.user.email, vars: { etkinlik: event.name, takim: m.team.name, baglanti: `${env().APP_URL}/team/${m.team.id}` } });
    }
    await writeAudit(tx, { actorId: actor.id, eventId, action: "team.published", entityType: "Event", entityId: eventId, metadata: { members: members.length } });
  });
}

/**
 * Gerekçeli manuel üye değişikliği: üyeyi başka takıma taşı, atanmamış katılımcıyı ekle veya takımdan çıkar.
 * Eski üyelik kapatılır (leftAt), böylece çıkarılan kişinin takım yetkileri hemen biter; kayıt silinmez.
 */
export async function changeMember(actor: Actor, eventId: string, raw: unknown, now = new Date()) {
  await requireEventOrganizer(actor, eventId);
  const input = memberChangeSchema.parse(raw);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    const active = await tx.teamMember.findFirst({ where: { eventId, userId: input.userId, leftAt: null } });
    if (active?.teamId === input.toTeamId) throw new ConflictError("Kişi zaten bu takımda.");
    let category = active?.category ?? null;
    if (!category) {
      const membership = await tx.eventMembership.findFirst({ where: { eventId, userId: input.userId, role: "PARTICIPANT" }, select: { category: true } });
      if (!membership) throw new NotFoundError("Katılımcı bulunamadı.");
      if (!membership.category) throw new ValidationError("Katılımcının kategorisi (programcı/tasarımcı) belirlenmemiş.");
      category = membership.category;
    }
    if (input.toTeamId && !(await tx.team.findFirst({ where: { id: input.toTeamId, eventId }, select: { id: true } }))) throw new NotFoundError("Takım bulunamadı.");
    if (!active && !input.toTeamId) throw new ConflictError("Kişi zaten bir takımda değil.");
    if (active) await tx.teamMember.update({ where: { id: active.id }, data: { leftAt: now, leftReason: input.reason, changedById: actor.id } });
    if (input.toTeamId) await tx.teamMember.create({ data: { teamId: input.toTeamId, eventId, userId: input.userId, category, changedById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: input.toTeamId ? (active ? "team.member_moved" : "team.member_added") : "team.member_removed", entityType: "TeamMember", entityId: input.userId, metadata: { from: active?.teamId ?? null, to: input.toTeamId, reason: input.reason } });
  });
}

/** Takım profili: aktif üye veya organizatör düzenler (eş zamanlı düzenlemede sürüm kontrolü). */
export async function updateTeamProfile(actor: Actor, teamId: string, raw: unknown) {
  const access = await getTeamAccess(actor, teamId);
  if (!access.isMember && !access.isOrganizer) throw new NotFoundError("Takım bulunamadı.");
  const input = teamProfileSchema.parse(raw);
  await db.$transaction(async (tx) => {
    const { version, ...data } = input;
    const changed = await tx.team.updateMany({ where: { id: teamId, version }, data: { ...data, version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Takım profili başka bir üye tarafından değiştirildi. Sayfayı yenileyin.");
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "team.profile_updated", entityType: "Team", entityId: teamId });
  });
}

/** Takım logosu: aktif üye veya organizatör yükler; `file` null ise kaldırılır. Eski dosya işlem tamamlanınca silinir. */
export async function updateTeamLogo(actor: Actor, teamId: string, file: File | null) {
  const access = await getTeamAccess(actor, teamId);
  if (!access.isMember && !access.isOrganizer) throw new NotFoundError("Takım bulunamadı.");
  const url = file ? await storeUpload(file, 512) : null;
  let previous: string | null;
  try {
    previous = await db.$transaction(async (tx) => {
      await lockEditableEvent(tx, access.team.eventId);
      const team = await tx.team.findUniqueOrThrow({ where: { id: teamId }, select: { logoUrl: true } });
      await tx.team.update({ where: { id: teamId }, data: { logoUrl: url } });
      await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: url ? "team.logo_updated" : "team.logo_removed", entityType: "Team", entityId: teamId });
      return team.logoUrl;
    });
  } catch (error) {
    await releaseUpload(url);
    throw error;
  }
  await releaseUpload(previous);
  return { url };
}
