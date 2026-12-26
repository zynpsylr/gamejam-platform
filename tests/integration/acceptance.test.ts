/**
 * Gereksinim dokümanındaki kritik kabul senaryolarından, diğer test dosyalarında doğrudan karşılığı olmayanlar.
 * Tüm 24 senaryonun test eşlemesi: docs/TEST_REPORT.md
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { fetchGithubSummary } from "@/lib/github";
import { publishRankedResults, saveCriterion as saveApplicationCriterion, saveReview } from "@/modules/admissions/service";
import { retryFailedEmails } from "@/modules/announcements/service";
import { castVote, saveCriterion as saveJuryCriterion } from "@/modules/jury/service";
import { uploadMedia } from "@/modules/media/service";
import { processEmailBatch } from "@/modules/notifications/service";
import { addMembership, createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;

describe("kritik kabul senaryoları", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });
  afterEach(() => vi.unstubAllGlobals());

  it("4 · e-posta hatası kabul kaydını geri almaz; başarısız gönderim yönetici tarafından yeniden denenir", async () => {
    const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "CANDIDATE_REVIEW", applicationOpensAt: new Date(Date.now() - 20 * 24 * H), applicationClosesAt: new Date(Date.now() - 24 * H), startsAt: new Date(Date.now() + 10 * 24 * H), endsAt: new Date(Date.now() + 20 * 24 * H), applicationSettings: { create: { isEnabled: true, invitationResponseHours: 48 } } });
    await db.eventSettings.update({ where: { eventId: event.id }, data: { programmerQuota: 1 } });
    const [organizer, admin] = await Promise.all([createActor(), createActor({ globalRoles: ["SYSTEM_ADMIN"] })]);
    await addMembership(event.id, organizer.id, "ORGANIZER");
    const criterion = await saveApplicationCriterion(organizer, event.id, { name: "Motivasyon", weight: 100, maxScore: 10, isActive: true, sortOrder: 1 });
    const faculty = await db.faculty.create({ data: { name: "Kabul Fakültesi" } });
    const application = await db.application.create({ data: { eventId: event.id, facultyId: faculty.id, email: "a@baun.edu.tr", emailVerifiedAt: new Date(), fullName: "Aday", studentNumber: "2027001", phone: "05550000000", departmentName: "Bilgisayar", grade: 2, gpa: 3, category: "PROGRAMMER", studentStatus: "VERIFIED", status: "UNDER_REVIEW" } });
    await saveReview(organizer, event.id, application.id, { scores: { [criterion.id]: 8 } });

    vi.mocked(sendMail).mockRejectedValue(new Error("SMTP kapalı"));
    await publishRankedResults(organizer, event.id);
    await processEmailBatch();
    const mail = await db.emailOutbox.findFirstOrThrow({ where: { to: "a@baun.edu.tr" } });
    expect(mail.status).toBe("PENDING");
    await db.emailOutbox.update({ where: { id: mail.id }, data: { attempts: 5, availableAt: new Date(0) } });
    await processEmailBatch();
    expect((await db.emailOutbox.findUniqueOrThrow({ where: { id: mail.id } })).status).toBe("FAILED");
    const kept = await db.application.findUniqueOrThrow({ where: { id: application.id }, include: { admission: true } });
    expect(kept.status).toBe("ACCEPTED");
    expect(kept.admission?.status).toBe("INVITED");

    await expect(retryFailedEmails(organizer)).rejects.toThrow();
    expect(await retryFailedEmails(admin)).toEqual({ count: 1 });
    vi.mocked(sendMail).mockResolvedValue({ delivered: true, messageId: "test" });
    await processEmailBatch();
    expect((await db.emailOutbox.findUniqueOrThrow({ where: { id: mail.id } })).status).toBe("SENT");
  });

  it("15 · geçersiz jüri ölçütü ağırlığı ve puan aralığı sunucuda reddedilir", async () => {
    const event = await createTestEvent({ publishStatus: "PUBLISHED" });
    const organizer = await createActor();
    await addMembership(event.id, organizer.id, "ORGANIZER");
    for (const bad of [{ weight: 0, maxScore: 10 }, { weight: 101, maxScore: 10 }, { weight: 10, maxScore: 0 }, { weight: -5, maxScore: 10 }, { weight: 1.5, maxScore: 10 }]) {
      await expect(saveJuryCriterion(organizer, event.id, null, { name: "Ölçüt", ...bad })).rejects.toThrow();
    }
    expect(await db.evaluationCriterion.count()).toBe(0);
    await saveJuryCriterion(organizer, event.id, null, { name: "Ölçüt", weight: 30, maxScore: 10 });
    expect(await db.evaluationCriterion.count()).toBe(1);
  });

  it("19 · görsel uzantılı ama görsel olmayan dosya ve betik içeren SVG medya olarak kabul edilmez", async () => {
    const event = await createTestEvent({ publishStatus: "PUBLISHED" });
    const participant = await createActor();
    await addMembership(event.id, participant.id, "PARTICIPANT");
    const fake = new File([new TextEncoder().encode("<?php system($_GET['c']); ?>")], "foto.jpg", { type: "image/jpeg" });
    const svg = new File([new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')], "x.svg", { type: "image/svg+xml" });
    await expect(uploadMedia(participant, event.id, fake, { visibility: "PUBLIC" })).rejects.toThrow();
    await expect(uploadMedia(participant, event.id, svg, { visibility: "PUBLIC" })).rejects.toThrow();
    expect(await db.mediaItem.count()).toBe(0);
  });

  it("21 · GitHub API kesintisinde veya zaman aşımında özet boş döner, hata fırlatılmaz", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(fetchGithubSummary("https://github.com/ornek")).resolves.toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", { status: 403 })));
    await expect(fetchGithubSummary("https://github.com/ornek")).resolves.toBeNull();
    vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) => new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("timeout", "TimeoutError"))))));
    await expect(fetchGithubSummary("https://github.com/ornek", 50)).resolves.toBeNull();
    await expect(fetchGithubSummary("https://evil.example/ornek")).resolves.toBeNull();
  });

  it("24 · eş zamanlı halk oylarında kişi başı tek oy kalır ve toplam tutarlıdır", async () => {
    const now = Date.now();
    const event = await createTestEvent({ publishStatus: "PUBLISHED", publicVoteStartsAt: new Date(now - H), publicVoteEndsAt: new Date(now + H), competitionStartsAt: new Date(now - 50 * H), competitionEndsAt: new Date(now - 5 * H), submissionDeadline: new Date(now - 5 * H) });
    const games: { id: string }[] = [];
    for (const n of [1, 2]) {
      const team = await db.team.create({ data: { eventId: event.id, number: n, name: "Takım " + n } });
      const game = await db.game.create({ data: { eventId: event.id, teamId: team.id, title: "Oyun " + n } });
      const v = await db.gameVersion.create({ data: { gameId: game.id, number: 1, entryPath: "index.html", fileCount: 1, totalBytes: 1, archiveBytes: 1, checksum: "x" } });
      games.push(await db.game.update({ where: { id: game.id }, data: { finalVersionId: v.id, submittedAt: new Date(now - 6 * H), publishStatus: "APPROVED", publishedAt: new Date() } }));
    }
    const voters = await Promise.all(Array.from({ length: 12 }, () => createActor()));
    await db.user.updateMany({ where: { id: { in: voters.map((v) => v.id) } }, data: { emailVerified: true } });
    // Aynı kişi iki oyuna aynı anda oy verir; diğerleri paralel oy verir.
    const results = await Promise.allSettled([
      ...voters.map((v, i) => castVote(v, games[i % 2].id)),
      castVote(voters[0], games[1].id), castVote(voters[0], games[0].id), castVote(voters[0], games[1].id),
    ]);
    expect(results.filter((r) => r.status === "rejected")).toEqual([]);
    expect(await db.publicVote.count({ where: { eventId: event.id } })).toBe(12);
    expect(await db.publicVote.count({ where: { eventId: event.id, userId: voters[0].id } })).toBe(1);
  });
});
