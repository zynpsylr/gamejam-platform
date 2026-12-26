import "server-only";
import { UPLOAD_URL, UPLOAD_URL_PREFIX } from "@/config/uploads";
import { type Actor, hasEventRole, isSystemAdmin } from "@/lib/authorization";
import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { readImage } from "@/lib/storage";
import { getTeamAccess } from "@/modules/teams/access";

/**
 * Yüklenen görsel yalnızca kullanıldığı yerin kuralıyla görünür:
 * - Etkinlik görseli: yayındaki/arşivlenmiş etkinlikte herkese, taslakta etkinliğin organizatörüne.
 * - Profil fotoğrafı: kişi yayındaki bir etkinliğin ekibinde "herkese açık" ise herkese, değilse kendisine ve sistem yöneticisine.
 * - Takım logosu: takımın oyunu yayındaysa herkese, değilse takım çalışma alanını görebilenlere.
 */
export async function getUploadedImage(actor: Actor | null, key: string) {
  const url = UPLOAD_URL_PREFIX + key;
  if (!UPLOAD_URL.test(url)) throw new NotFoundError();
  const [themes, users, teams] = await Promise.all([
    db.eventTheme.findMany({ where: { OR: [{ logoUrl: url }, { coverImageUrl: url }, { mascotImageUrl: url }] }, select: { eventId: true, event: { select: { publishStatus: true } } } }),
    db.user.findMany({ where: { image: url }, select: { id: true, isActive: true, eventMemberships: { where: { isPublic: true, event: { publishStatus: { not: "DRAFT" } } }, take: 1, select: { id: true } } } }),
    db.team.findMany({ where: { logoUrl: url }, select: { id: true, game: { select: { publishStatus: true, finalVersionId: true, event: { select: { publishStatus: true } } } } } }),
  ]);
  const isPublic = themes.some((t) => t.event.publishStatus !== "DRAFT") || users.some((u) => u.isActive && u.eventMemberships.length > 0) || teams.some((t) => t.game?.publishStatus === "APPROVED" && !!t.game.finalVersionId && t.game.event.publishStatus !== "DRAFT");
  let allowed = isPublic;
  if (!allowed && actor) {
    allowed = users.some((u) => u.id === actor.id) || (users.length > 0 && isSystemAdmin(actor));
    for (const theme of themes) allowed ||= await hasEventRole(actor, theme.eventId, ["ORGANIZER"]);
    for (const team of teams) allowed ||= await getTeamAccess(actor, team.id).then(() => true, () => false);
  }
  if (!allowed) throw new NotFoundError();
  return { bytes: await readImage(key), isPublic };
}
