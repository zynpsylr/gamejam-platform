import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { DbTx } from "@/lib/db";

export type AuditEntry = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  eventId?: string | null;
  metadata?: Prisma.InputJsonValue;
};

/** Denetim kaydı yazar. Kritik işlemlerde işlemle aynı transaction istemcisi verilmelidir. */
export async function writeAudit(tx: DbTx, entry: AuditEntry): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      eventId: entry.eventId ?? null,
      metadata: entry.metadata,
    },
  });
}
