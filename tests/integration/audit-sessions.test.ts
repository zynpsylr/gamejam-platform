import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { writeAudit } from "@/modules/audit/service";
import { listAuditLogs } from "@/modules/audit/queries";
import { revokeOtherSessions, revokeOwnSession } from "@/modules/users/service";
import { listOwnSessions } from "@/modules/users/queries";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));

describe("denetim kaydı ve oturum iptali", () => {
  beforeEach(resetDatabase);

  it("denetim kaydını yalnızca sistem yöneticisi okur; filtre ve sayfalama çalışır", async () => {
    const [admin, organizer] = await Promise.all([createActor({ globalRoles: ["SYSTEM_ADMIN"] }), createActor({ name: "Ayşe Organizatör" })]);
    const event = await createTestEvent();
    await db.eventMembership.create({ data: { eventId: event.id, userId: organizer.id, role: "ORGANIZER" } });
    for (let i = 0; i < 55; i++) await writeAudit(db, { actorId: organizer.id, eventId: event.id, action: "payment.paid", entityType: "InstructorPayment" });
    await writeAudit(db, { actorId: null, action: "results.published_scheduled", entityType: "Event" });
    await expect(listAuditLogs(organizer, { page: 1 })).rejects.toThrow(/yetkiniz yok/);
    const first = await listAuditLogs(admin, { page: 1, q: "payment" });
    expect([first.total, first.pageCount, first.rows.length]).toEqual([55, 2, 50]);
    expect((await listAuditLogs(admin, { page: 9, event: event.id })).page).toBe(2);
    expect((await listAuditLogs(admin, { page: 1, q: "ayşe" })).total).toBe(55);
    expect((await listAuditLogs(admin, { page: 1, to: "2020-01-01" })).total).toBe(0);
  });

  it("kullanıcı kendi oturumlarını görür ve kapatır; başkasının oturumuna dokunamaz", async () => {
    const [me, other] = await Promise.all([createActor(), createActor()]);
    const session = (userId: string, token: string, days = 1) => db.session.create({ data: { userId, token, expiresAt: new Date(Date.now() + days * 86_400_000), userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36" } });
    const [current, second, third, foreign] = [await session(me.id, "a"), await session(me.id, "b"), await session(me.id, "c"), await session(other.id, "d")];
    await session(me.id, "e", -1);
    const list = await listOwnSessions(me, current.id);
    expect(list).toHaveLength(3);
    expect(list.find((s) => s.isCurrent)).toMatchObject({ id: current.id, device: "Chrome · Windows" });
    expect(JSON.stringify(list)).not.toContain("token");
    await expect(revokeOwnSession(me, foreign.id)).rejects.toThrow(/bulunamadı/);
    await revokeOwnSession(me, second.id);
    expect(await db.session.findUnique({ where: { id: second.id } })).toBeNull();
    await revokeOtherSessions(me, current.id);
    expect(await db.session.findUnique({ where: { id: third.id } })).toBeNull();
    expect((await listOwnSessions(me, current.id)).map((s) => s.id)).toEqual([current.id]);
    expect(await db.session.count({ where: { userId: other.id } })).toBe(1);
  });
});
