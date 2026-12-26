import "server-only";
import type { DbTx } from "@/lib/db";
import { ConflictError, NotFoundError } from "@/lib/errors";

/** Etkinlik satırını transaction boyunca kilitler (eş zamanlı kontenjan/takım işlemleri sırayla çalışır). Arşivde değişiklik yok. */
export async function lockEditableEvent(tx: DbTx, eventId: string) {
  await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id: eventId }, include: { settings: true } });
  if (!event) throw new NotFoundError("Etkinlik bulunamadı.");
  if (event.publishStatus === "ARCHIVED") throw new ConflictError("Arşivlenmiş etkinlik değiştirilemez.");
  return event;
}
