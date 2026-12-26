import "server-only";
import { randomUUID, createHash } from "node:crypto";
import { db, type DbTx } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { discardGameBuild, discardImage, storeImage, writeGameBuild } from "@/lib/storage";
import { storage } from "@/lib/storage-backend";
import { assertCleanFile } from "@/lib/virus-scan";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { enqueueEmail } from "@/modules/notifications/service";
import { getTeamAccess } from "@/modules/teams/access";
import { requireGameOrganizer } from "./access";
import { GAME_LIMITS, GameArchiveError, inspectGameArchive } from "./build";
import { PUBLISH_TRANSITIONS, submissionWindow } from "./rules";
import { finalVersionSchema, gameInfoSchema, gameRolesSchema, linkVersionSchema, overrideFinalSchema, publicationSchema, screenshotSchema, versionNotesSchema } from "./schemas";

export const MAX_SCREENSHOTS = 6;

/** Takımın oyununu değiştirmek: yalnızca aktif üye, teslim penceresi açıkken. Kontrol, etkinlik satırı kilitliyken yapılır (süre uzatmasıyla yarışmaz). */
async function lockTeamWindow(tx: DbTx, actor: Actor, teamId: string) {
  const access = await getTeamAccess(actor, teamId);
  if (!access.isMember) throw new NotFoundError("Takım bulunamadı.");
  const event = await lockEditableEvent(tx, access.team.eventId);
  const window = submissionWindow(event);
  if (!window.open) throw new ConflictError(window.closed ? "Teslim süresi doldu; oyun artık değiştirilemez." : "Oyun teslimi henüz açılmadı. Yarışma başladığında teslim yapabilirsiniz.");
  return { access, event };
}

async function teamGame(tx: DbTx, teamId: string) {
  const game = await tx.game.findUnique({ where: { teamId } });
  if (!game) throw new ConflictError("Önce oyun bilgilerini kaydedin.");
  return game;
}

/** Sıradaki sürüm numarası; sürüm sınırı dolduysa hata. Etkinlik satırı kilitliyken çağrılır. */
async function nextVersionNumber(tx: DbTx, gameId: string) {
  const last = await tx.gameVersion.aggregate({ where: { gameId }, _max: { number: true }, _count: true });
  if (last._count >= GAME_LIMITS.versionsPerGame) throw new ConflictError(`Bir oyun için en fazla ${GAME_LIMITS.versionsPerGame} sürüm eklenebilir.`);
  return (last._max.number ?? 0) + 1;
}

export async function saveGameInfo(actor: Actor, teamId: string, raw: unknown) {
  const { version, ...input } = gameInfoSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const { access } = await lockTeamWindow(tx, actor, teamId);
    const existing = await tx.game.findUnique({ where: { teamId }, select: { id: true } });
    if (!existing) {
      const game = await tx.game.create({ data: { eventId: access.team.eventId, teamId, ...input } });
      await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.created", entityType: "Game", entityId: game.id });
      return game;
    }
    const changed = await tx.game.updateMany({ where: { id: existing.id, version }, data: { ...input, version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Oyun bilgileri başka bir üye tarafından değiştirildi. Sayfayı yenileyin.");
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.updated", entityType: "Game", entityId: existing.id });
    return existing;
  });
}

/** Ekip künyesi: her aktif üyenin oyundaki görevi. Ayrılan veya başka takımdaki kişi güncellenemez. */
export async function saveGameRoles(actor: Actor, teamId: string, raw: unknown) {
  const { roles } = gameRolesSchema.parse(raw);
  await db.$transaction(async (tx) => {
    const { access } = await lockTeamWindow(tx, actor, teamId);
    for (const [userId, gameRole] of Object.entries(roles)) {
      const changed = await tx.teamMember.updateMany({ where: { teamId, userId, leftAt: null }, data: { gameRole } });
      if (!changed.count) throw new NotFoundError("Takım üyesi bulunamadı. Sayfayı yenileyin.");
    }
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.roles_updated", entityType: "Team", entityId: teamId });
  });
}

/** Dosya işlenmeden önceki hızlı denetim: üyelik, teslim penceresi ve oyun kaydı. */
export async function assertCanUploadGame(actor: Actor, teamId: string) {
  await db.$transaction((tx) => lockTeamWindow(tx, actor, teamId).then(() => teamGame(tx, teamId)));
}

/**
 * Yeni HTML5 sürümü. Arşiv önce bellekte doğrulanır, dosyalar yeni sürüm klasörüne yazılır, sonra kayıt transaction içinde oluşturulur.
 * Transaction başarısız olursa yazılan klasör silinir; kayıtlı sürümler hiçbir zaman değiştirilmez.
 */
export async function uploadGameVersion(actor: Actor, teamId: string, file: File, raw: unknown) {
  const { notes } = versionNotesSchema.parse(raw);
  if (!/\.zip$/i.test(file.name)) throw new ValidationError("Derleme .zip uzantılı olmalı.");
  if (file.size > GAME_LIMITS.archiveBytes) throw new ValidationError("Arşiv en fazla 80 MB olabilir.");
  await assertCanUploadGame(actor, teamId);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let build;
  try {
    build = inspectGameArchive(bytes);
  } catch (error) {
    if (error instanceof GameArchiveError) throw new ValidationError(error.message);
    throw error;
  }
  const maxFiles = storage().maxGameFiles;
  if (maxFiles && build.fileCount > maxFiles) throw new ValidationError(`Arşivde en fazla ${maxFiles} dosya olabilir. Görselleri ve sesleri tek pakette birleştirin.`);
  await assertCleanFile(bytes);
  const versionId = randomUUID();
  await writeGameBuild(versionId, build.files);
  try {
    return await db.$transaction(async (tx) => {
      const { access } = await lockTeamWindow(tx, actor, teamId);
      const game = await teamGame(tx, teamId);
      const created = await tx.gameVersion.create({
        data: {
          id: versionId, gameId: game.id, number: await nextVersionNumber(tx, game.id), notes, entryPath: build.entryPath, fileCount: build.fileCount,
          totalBytes: build.totalBytes, archiveBytes: bytes.length, checksum: createHash("sha256").update(bytes).digest("hex"), createdById: actor.id,
        },
      });
      await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.version_uploaded", entityType: "GameVersion", entityId: created.id, metadata: { number: created.number, files: build.fileCount, bytes: bytes.length } });
      return created;
    });
  } catch (error) {
    await discardGameBuild(versionId);
    throw error;
  }
}

/** Unity, Godot gibi motorlarla yapılıp itch.io veya GitHub Releases'te yayınlanan oyun: sürüm, dosya yerine harici sayfanın adresini taşır. */
export async function addLinkVersion(actor: Actor, teamId: string, raw: unknown) {
  const { externalUrl, notes } = linkVersionSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const { access } = await lockTeamWindow(tx, actor, teamId);
    const game = await teamGame(tx, teamId);
    const created = await tx.gameVersion.create({ data: { gameId: game.id, number: await nextVersionNumber(tx, game.id), notes, externalUrl, createdById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.version_linked", entityType: "GameVersion", entityId: created.id, metadata: { number: created.number, externalUrl } });
    return created;
  });
}

/** Nihai teslim: takım bir sürümü jüriye gidecek sürüm olarak seçer. Son tarihe kadar değiştirilebilir; değişiklik yayın onayını sıfırlar. */
export async function submitFinalVersion(actor: Actor, teamId: string, raw: unknown) {
  const { versionId } = finalVersionSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const { access, event } = await lockTeamWindow(tx, actor, teamId);
    const game = await teamGame(tx, teamId);
    const version = await tx.gameVersion.findFirst({ where: { id: versionId, gameId: game.id } });
    if (!version) throw new NotFoundError("Sürüm bulunamadı.");
    await tx.game.update({
      where: { id: game.id },
      data: { finalVersionId: version.id, submittedAt: new Date(), submittedById: actor.id, version: { increment: 1 }, ...(game.publishStatus !== "PENDING" && game.finalVersionId !== version.id ? { publishStatus: "PENDING", publishedAt: null } : {}) },
    });
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.submitted", entityType: "Game", entityId: game.id, metadata: { versionId: version.id, number: version.number, previous: game.finalVersionId } });
    const members = await tx.teamMember.findMany({ where: { teamId, leftAt: null }, select: { user: { select: { email: true } } } });
    for (const m of members) {
      await enqueueEmail(tx, {
        dedupeKey: `game-submitted:${game.id}:${version.id}:${m.user.email}`,
        to: m.user.email,
        subject: `${event.name} · Oyun teslim edildi`,
        text: `"${game.title}" oyununuzun ${version.number}. sürümü nihai teslim olarak kaydedildi.\nSon teslim tarihine kadar başka bir sürümü seçebilirsiniz.\n\n${env().APP_URL}/team/${teamId}/game`,
      });
    }
    return version;
  });
}

/** Organizatör müdahalesi: son tarihten sonra da (jüri başlayana kadar) nihai sürümü gerekçeyle değiştirebilir. */
export async function overrideFinalVersion(actor: Actor, gameId: string, raw: unknown) {
  const { versionId, reason } = overrideFinalSchema.parse(raw);
  const { eventId } = await requireGameOrganizer(actor, gameId);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    if (submissionWindow(event).juryStarted) throw new ConflictError("Jüri değerlendirmesi başladı; nihai sürüm artık değiştirilemez.");
    const game = await tx.game.findUniqueOrThrow({ where: { id: gameId } });
    const version = await tx.gameVersion.findFirst({ where: { id: versionId, gameId } });
    if (!version) throw new NotFoundError("Sürüm bulunamadı.");
    if (game.finalVersionId === version.id) throw new ConflictError("Bu sürüm zaten nihai sürüm.");
    await tx.game.update({ where: { id: gameId }, data: { finalVersionId: version.id, submittedAt: game.submittedAt ?? new Date(), submittedById: game.submittedById ?? actor.id, version: { increment: 1 } } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "game.final_overridden", entityType: "Game", entityId: gameId, metadata: { reason, from: game.finalVersionId, to: version.id } });
    return version;
  });
}

/** Yayın onayı. Yalnızca teslim edilmiş oyun yayınlanabilir; kararlar takıma bildirilir. */
export async function reviewPublication(actor: Actor, gameId: string, raw: unknown) {
  const { status, note, version } = publicationSchema.parse(raw);
  const { eventId, teamId } = await requireGameOrganizer(actor, gameId);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    const game = await tx.game.findUniqueOrThrow({ where: { id: gameId } });
    if (game.version !== version) throw new ConflictError("Oyun bu arada değişti. Sayfayı yenileyip yeniden inceleyin.");
    if (!PUBLISH_TRANSITIONS[game.publishStatus]?.includes(status)) throw new ConflictError("Bu yayın durumuna geçilemez.");
    if (status === "APPROVED" && (!game.submittedAt || !game.finalVersionId)) throw new ConflictError("Teslim edilmemiş oyun yayınlanamaz.");
    await tx.game.update({ where: { id: gameId }, data: { publishStatus: status, publishNote: note, reviewedById: actor.id, publishedAt: status === "APPROVED" ? new Date() : null, version: { increment: 1 } } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "game.publication_" + status.toLowerCase(), entityType: "Game", entityId: gameId, metadata: { from: game.publishStatus, note } });
    if (status === "APPROVED" || status === "REJECTED") {
      const members = await tx.teamMember.findMany({ where: { teamId, leftAt: null }, select: { user: { select: { email: true } } } });
      const text = status === "APPROVED" ? `"${game.title}" oyun galerisinde yayınlandı.\n\n${env().APP_URL}/games/${gameId}` : `"${game.title}" için yayın talebi reddedildi.\nGerekçe: ${note}\n\n${env().APP_URL}/team/${teamId}/game`;
      for (const m of members) {
        await enqueueEmail(tx, { dedupeKey: `game-publication:${gameId}:${status}:${game.version}:${m.user.email}`, to: m.user.email, subject: `${event.name} · Oyun yayın kararı`, text });
      }
    }
  });
}

/** Kapak ve ekran görüntüleri: görsel önce yeniden kodlanıp kaydedilir, kayıt başarısız olursa dosya silinir. */
export async function setGameCover(actor: Actor, teamId: string, file: File) {
  const key = await storeImage(file, 1600);
  try {
    await db.$transaction(async (tx) => {
      const { access } = await lockTeamWindow(tx, actor, teamId);
      const game = await teamGame(tx, teamId);
      await tx.game.update({ where: { id: game.id }, data: { coverKey: key } });
      await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.cover_updated", entityType: "Game", entityId: game.id });
    });
  } catch (error) {
    await discardImage(key);
    throw error;
  }
}

export async function addScreenshot(actor: Actor, teamId: string, file: File, raw: unknown) {
  const { caption } = screenshotSchema.parse(raw);
  const key = await storeImage(file);
  try {
    await db.$transaction(async (tx) => {
      const { access } = await lockTeamWindow(tx, actor, teamId);
      const game = await teamGame(tx, teamId);
      const active = await tx.gameScreenshot.count({ where: { gameId: game.id, removedAt: null } });
      if (active >= MAX_SCREENSHOTS) throw new ConflictError(`En fazla ${MAX_SCREENSHOTS} ekran görüntüsü eklenebilir.`);
      const last = await tx.gameScreenshot.aggregate({ where: { gameId: game.id }, _max: { position: true } });
      const shot = await tx.gameScreenshot.create({ data: { gameId: game.id, storageKey: key, caption, position: (last._max.position ?? 0) + 1 } });
      await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.screenshot_added", entityType: "GameScreenshot", entityId: shot.id });
    });
  } catch (error) {
    await discardImage(key);
    throw error;
  }
}

export async function removeScreenshot(actor: Actor, teamId: string, screenshotId: string) {
  await db.$transaction(async (tx) => {
    const { access } = await lockTeamWindow(tx, actor, teamId);
    const game = await teamGame(tx, teamId);
    const changed = await tx.gameScreenshot.updateMany({ where: { id: screenshotId, gameId: game.id, removedAt: null }, data: { removedAt: new Date() } });
    if (!changed.count) throw new NotFoundError("Ekran görüntüsü bulunamadı.");
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "game.screenshot_removed", entityType: "GameScreenshot", entityId: screenshotId });
  });
}
