import "server-only";
import { db, type DbTx } from "@/lib/db";
import { type Actor, hasEventRole, isSystemAdmin } from "@/lib/authorization";
import { ConflictError, NotFoundError } from "@/lib/errors";

export type TrainingAccess = {
  training: { id: string; eventId: string; title: string; startsAt: Date; endsAt: Date; status: "SCHEDULED" | "COMPLETED" | "CANCELLED"; version: number };
  isOrganizer: boolean;
  /** Bu eğitime atanmış eğitmen veya yardımcı eğitmen. */
  isInstructor: boolean;
  isParticipant: boolean;
  /** Etkinlik arşivlendiyse kayıtlar salt okunurdur. */
  eventArchived: boolean;
};

/**
 * Eğitime erişim: organizatör (ve sistem yöneticisi), eğitimin eğitmenleri, etkinliğin katılımcıları ve etkinlik ekibindeki eğitmenler görebilir.
 * Diğerleri için kayıt "bulunamadı" sayılır (varlık sızdırılmaz).
 */
export async function getTrainingAccess(actor: Actor, trainingId: string, tx: DbTx = db): Promise<TrainingAccess> {
  const training = await tx.training.findUnique({ where: { id: trainingId }, select: { id: true, eventId: true, title: true, startsAt: true, endsAt: true, status: true, version: true, event: { select: { publishStatus: true } } } });
  if (!training) throw new NotFoundError("Eğitim bulunamadı.");
  const [memberships, instructor] = await Promise.all([
    tx.eventMembership.findMany({ where: { eventId: training.eventId, userId: actor.id }, select: { role: true } }),
    tx.trainingInstructor.findUnique({ where: { trainingId_userId: { trainingId, userId: actor.id } }, select: { id: true } }),
  ]);
  const roles = memberships.map((m) => m.role);
  const isOrganizer = isSystemAdmin(actor) || roles.includes("ORGANIZER");
  const access = { isOrganizer, isInstructor: !!instructor, isParticipant: roles.includes("PARTICIPANT") };
  const canView = isOrganizer || access.isInstructor || access.isParticipant || roles.includes("INSTRUCTOR") || roles.includes("ASSISTANT_INSTRUCTOR");
  // Taslak etkinliğin eğitimleri yalnızca organizatöre görünür.
  if (!canView || (training.event.publishStatus === "DRAFT" && !isOrganizer)) throw new NotFoundError("Eğitim bulunamadı.");
  const { event: _event, ...rest } = training;
  void _event;
  return { training: rest, ...access, eventArchived: training.event.publishStatus === "ARCHIVED" };
}

export function requireTrainingStaff(access: TrainingAccess) {
  if (!access.isOrganizer && !access.isInstructor) throw new NotFoundError("Eğitim bulunamadı.");
}
/** Arşivlenmiş etkinliğin eğitim, yoklama ve hakediş kayıtları değiştirilemez. */
export function requireNotArchived(access: TrainingAccess) {
  if (access.eventArchived) throw new ConflictError("Arşivlenmiş etkinlik değiştirilemez.");
}
export function requireOrganizer(access: TrainingAccess) {
  if (!access.isOrganizer) throw new NotFoundError("Eğitim bulunamadı.");
}
export async function requireEventOrganizer(actor: Actor, eventId: string) {
  if (!(await hasEventRole(actor, eventId, ["ORGANIZER"]))) throw new NotFoundError("Etkinlik bulunamadı.");
}
