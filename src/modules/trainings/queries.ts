import "server-only";
import { db } from "@/lib/db";
import { type Actor, isSystemAdmin } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { readMaterial } from "@/lib/storage";
import { getTrainingAccess, requireEventOrganizer } from "./access";

const PERSON = { select: { id: true, name: true } } as const;

/** Panel: kullanıcının açabildiği eğitimler (kural: getTrainingAccess; jüri üyeliği yetmez). Organizatör taslak etkinliğinkileri de görür. */
export async function listMyTrainings(actor: Actor) {
  const memberships = await db.eventMembership.findMany({ where: { userId: actor.id }, select: { eventId: true, role: true } });
  const organizerOf = memberships.filter((m) => m.role === "ORGANIZER").map((m) => m.eventId);
  const memberOf = [...new Set(memberships.filter((m) => m.role === "PARTICIPANT" || m.role === "INSTRUCTOR" || m.role === "ASSISTANT_INSTRUCTOR").map((m) => m.eventId))];
  return db.training.findMany({
    where: { OR: [{ eventId: { in: organizerOf } }, { eventId: { in: memberOf }, event: { publishStatus: { not: "DRAFT" } } }, { instructors: { some: { userId: actor.id } } }] },
    orderBy: [{ startsAt: "asc" }],
    select: { id: true, title: true, location: true, startsAt: true, endsAt: true, status: true, event: { select: { id: true, name: true } }, instructors: { select: { role: true, user: PERSON } } },
  });
}

export async function getTrainingDetail(actor: Actor, trainingId: string) {
  const access = await getTrainingAccess(actor, trainingId);
  const staff = access.isOrganizer || access.isInstructor;
  const training = await db.training.findUniqueOrThrow({
    where: { id: trainingId },
    select: {
      id: true, title: true, description: true, location: true, startsAt: true, endsAt: true, status: true, version: true, eventId: true,
      event: { select: { name: true, publishStatus: true } },
      instructors: { orderBy: { role: "asc" }, select: { role: true, user: PERSON } },
      materials: { where: staff ? {} : { isActive: true }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, url: true, originalName: true, size: true, isActive: true, createdAt: true, createdBy: PERSON } },
      questions: {
        where: staff ? {} : { isHidden: false },
        orderBy: { createdAt: "desc" },
        select: { id: true, body: true, isHidden: true, createdAt: true, author: PERSON, answers: { orderBy: { createdAt: "asc" }, select: { id: true, body: true, createdAt: true, author: PERSON } } },
      },
    },
  });
  const [ownFeedback, feedback, ownAttendance, ownDuration] = await Promise.all([
    access.isParticipant ? db.trainingFeedback.findUnique({ where: { trainingId_userId: { trainingId, userId: actor.id } }, select: { rating: true, comment: true } }) : null,
    staff ? db.trainingFeedback.findMany({ where: { trainingId }, orderBy: { createdAt: "desc" }, select: { rating: true, comment: true, createdAt: true } }) : null,
    access.isParticipant
      ? db.attendanceSession.findMany({ where: { trainingId }, orderBy: { startsAt: "asc" }, select: { id: true, title: true, startsAt: true, attendances: { where: { userId: actor.id }, select: { status: true, checkedInAt: true } } } })
      : null,
    access.isInstructor ? db.trainingDurationApproval.findUnique({ where: { trainingId_instructorId: { trainingId, instructorId: actor.id } }, select: { reportedMinutes: true, instructorNote: true, status: true, approvedMinutes: true, reviewNote: true } }) : null,
  ]);
  return { access, training, ownFeedback, feedback, ownAttendance, ownDuration };
}

/** Yüklenen materyal dosyası: eğitimi görebilenlere; gizlenmiş materyal yalnızca eğitim ekibine. */
export async function getMaterialFile(actor: Actor, materialId: string) {
  const material = await db.trainingMaterial.findUnique({ where: { id: materialId }, select: { trainingId: true, isActive: true, storageKey: true, originalName: true, mimeType: true } });
  if (!material?.storageKey || !material.originalName || !material.mimeType) throw new NotFoundError("Materyal bulunamadı.");
  const access = await getTrainingAccess(actor, material.trainingId);
  if (!material.isActive && !access.isOrganizer && !access.isInstructor) throw new NotFoundError("Materyal bulunamadı.");
  return { bytes: await readMaterial(material.storageKey), originalName: material.originalName, mimeType: material.mimeType };
}

/** Yönetim: etkinliğin eğitimleri ve form için ekip seçenekleri. */
export async function getEventTrainingsAdmin(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const event = await db.event.findUnique({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true, phase: true, startsAt: true, endsAt: true } });
  if (!event) throw new NotFoundError();
  const [trainings, staff] = await Promise.all([
    db.training.findMany({
      where: { eventId },
      orderBy: { startsAt: "asc" },
      select: {
        id: true, title: true, description: true, location: true, startsAt: true, endsAt: true, status: true, version: true,
        instructors: { select: { role: true, userId: true, user: PERSON } },
        _count: { select: { sessions: true, materials: true, questions: true, feedback: true } },
        approvals: { select: { status: true } },
      },
    }),
    db.eventMembership.findMany({ where: { eventId, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] }, user: { isActive: true } }, orderBy: { createdAt: "asc" }, select: { role: true, user: PERSON } }),
  ]);
  return { event, trainings, staff: staff.map((s) => ({ userId: s.user.id, name: s.user.name, role: s.role as "INSTRUCTOR" | "ASSISTANT_INSTRUCTOR" })), canAdmin: isSystemAdmin(actor) };
}
