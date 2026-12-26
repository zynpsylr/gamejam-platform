import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { addDefaultCriteria, assignAllJury, castVote, publishDueResults, publishResults, reopenEvaluation, saveAward, saveCriterion, saveEvaluation, setAssignment, setResultsScheduled, unpublishResults } from "@/modules/jury/service";
import { getGameVoteState, getJuryAdmin, getJuryEvaluation, getMyJuryAssignments, getPublicResults } from "@/modules/jury/queries";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;

async function setup() {
  const now = Date.now();
  const event = await createTestEvent({
    publishStatus: "PUBLISHED", phase: "COMPETITION", applicationOpensAt: new Date(now - 40 * 24 * H), applicationClosesAt: new Date(now - 30 * 24 * H), startsAt: new Date(now - 10 * 24 * H), endsAt: new Date(now + 10 * 24 * H),
    competitionStartsAt: new Date(now - 50 * H), competitionEndsAt: new Date(now - 5 * H), submissionDeadline: new Date(now - 5 * H), juryStartsAt: new Date(now - H), juryEndsAt: new Date(now + 24 * H),
    publicVoteStartsAt: new Date(now - H), publicVoteEndsAt: new Date(now + 24 * H), teamsPublishedAt: new Date(now - 60 * H),
  });
  const [organizer, juryA, juryB, member, visitor, other] = await Promise.all(Array.from({ length: 6 }, () => createActor()));
  await db.eventMembership.createMany({ data: [
    { eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: juryA.id, role: "JURY" }, { eventId: event.id, userId: juryB.id, role: "JURY" },
    { eventId: event.id, userId: member.id, role: "PARTICIPANT" },
  ] });
  await db.user.updateMany({ where: { id: { in: [visitor.id, member.id, other.id] } }, data: { emailVerified: true } });
  const games = [];
  for (const [n, userId] of [[1, member.id], [2, juryB.id]] as const) {
    const team = await db.team.create({ data: { eventId: event.id, number: n, name: "Takım " + n, members: { create: [{ eventId: event.id, userId, category: "PROGRAMMER" }] } } });
    const game = await db.game.create({ data: { eventId: event.id, teamId: team.id, title: "Oyun " + n } });
    const v = await db.gameVersion.create({ data: { gameId: game.id, number: 1, entryPath: "index.html", fileCount: 1, totalBytes: 10, archiveBytes: 10, checksum: "x" } });
    games.push(await db.game.update({ where: { id: game.id }, data: { finalVersionId: v.id, submittedAt: new Date(now - 6 * H), publishStatus: "APPROVED", publishedAt: new Date() } }));
  }
  return { event, organizer, juryA, juryB, member, visitor, other, games };
}

describe("jüri, ödüller ve halk oylaması", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("atama: çıkar çatışması atlanır; jüri yalnızca kendi atamasını görür ve değerlendirir; onay kilitler, ölçüt ölçeği kilitlenir", async () => {
    const { event, organizer, juryA, juryB, games } = await setup();
    await expect(addDefaultCriteria(juryA, event.id)).rejects.toThrow(/bulunamadı/);
    await addDefaultCriteria(organizer, event.id);
    expect((await assignAllJury(organizer, event.id)).created).toBe(3);
    await expect(setAssignment(organizer, event.id, { juryId: juryB.id, gameId: games[1].id, active: true })).rejects.toThrow(/takımında/);
    const mine = await getMyJuryAssignments(juryB);
    expect(mine.map((m) => m.game.title)).toEqual(["Oyun 1"]);
    const a = (await getMyJuryAssignments(juryA)).find((m) => m.game.title === "Oyun 1")!;
    await expect(getJuryEvaluation(juryB, a.id)).rejects.toThrow(/bulunamadı/);
    const view = await getJuryEvaluation(juryA, a.id);
    expect(view.canEdit).toBe(true);
    expect(view.playUrl).toContain(`/play/${games[0].finalVersionId}/`);
    const ids = view.criteria.map((c) => c.id);
    await expect(saveEvaluation(juryB, a.id, { scores: {}, submit: false, version: 0 })).rejects.toThrow(/bulunamadı/);
    await saveEvaluation(juryA, a.id, { scores: { [ids[0]]: 7 }, submit: false, version: 0 });
    await expect(saveEvaluation(juryA, a.id, { scores: { [ids[0]]: 8 }, submit: true, version: 1 })).rejects.toThrow(/tüm ölçütlere/);
    await expect(saveEvaluation(juryA, a.id, { scores: Object.fromEntries(ids.map((id) => [id, 11])), submit: true, version: 1 })).rejects.toThrow();
    await saveEvaluation(juryA, a.id, { scores: Object.fromEntries(ids.map((id) => [id, 8])), comment: "İyi", submit: true, version: 1 });
    await expect(saveEvaluation(juryA, a.id, { scores: Object.fromEntries(ids.map((id) => [id, 1])), submit: false, version: 2 })).rejects.toThrow(/Onaylanmış/);
    await expect(setAssignment(organizer, event.id, { juryId: juryA.id, gameId: games[0].id, active: false })).rejects.toThrow(/kaldırılamaz/);
    await expect(saveCriterion(organizer, event.id, ids[0], { name: "Eğlence", maxScore: 20, weight: 25 })).rejects.toThrow(/kilit|değiştirilemez/);
    await expect(saveCriterion(organizer, event.id, null, { name: "Yeni", maxScore: 10, weight: 10 })).rejects.toThrow(/yeni ölçüt/);
    const evaluation = await db.evaluation.findFirstOrThrow({ where: { assignmentId: a.id } });
    await reopenEvaluation(organizer, evaluation.id, { reason: "Puan girişinde hata bildirildi" });
    expect((await db.evaluation.findUniqueOrThrow({ where: { id: evaluation.id } })).status).toBe("DRAFT");
    expect(await db.auditLog.count({ where: { action: "evaluation.reopened" } })).toBe(1);
  });

  it("değerlendirme penceresi dışında puan verilemez", async () => {
    const { event, organizer, juryA, games } = await setup();
    await addDefaultCriteria(organizer, event.id);
    await setAssignment(organizer, event.id, { juryId: juryA.id, gameId: games[0].id, active: true });
    await db.event.update({ where: { id: event.id }, data: { juryEndsAt: new Date(Date.now() - 1000) } });
    const a = (await getMyJuryAssignments(juryA))[0];
    await expect(saveEvaluation(juryA, a.id, { scores: {}, submit: false, version: 0 })).rejects.toThrow(/sona erdi/);
  });

  it("sonuçlar tüm değerlendirmeler onaylanınca yayınlanır; yayından sonra ödül kilitli; halk oyu tek ve kendi oyununa değil", async () => {
    const { event, organizer, juryA, member, visitor, other, games } = await setup();
    await addDefaultCriteria(organizer, event.id);
    await setAssignment(organizer, event.id, { juryId: juryA.id, gameId: games[0].id, active: true });
    await saveAward(organizer, event.id, null, { name: "Birincilik", gameId: games[0].id });
    await expect(publishResults(organizer, event.id)).rejects.toThrow(/Tamamlanmamış 1/);
    const a = (await getMyJuryAssignments(juryA))[0];
    const crit = await db.evaluationCriterion.findMany({ where: { eventId: event.id } });
    await saveEvaluation(juryA, a.id, { scores: Object.fromEntries(crit.map((c) => [c.id, 10])), submit: true, version: 0 });
    expect((await getJuryAdmin(organizer, event.id)).results[0]).toMatchObject({ rank: 1, score: 100 });
    await expect(castVote(member, games[0].id)).rejects.toThrow(/Kendi takımınızın/);
    await castVote(visitor, games[0].id);
    await castVote(visitor, games[1].id);
    await castVote(other, games[1].id);
    expect(await db.publicVote.count({ where: { eventId: event.id } })).toBe(2);
    expect((await getGameVoteState(visitor, games[1].id)).myVote?.isThis).toBe(true);
    expect((await getGameVoteState(null, games[1].id)).votes).toBeNull();
    expect(await getPublicResults(event.id)).toBeNull();
    await publishResults(organizer, event.id);
    const results = await getPublicResults(event.id);
    expect(results?.awards.map((x) => x.game?.title)).toEqual(["Oyun 1"]);
    expect(results?.favorite).toMatchObject({ title: "Oyun 2", votes: 2 });
    await expect(saveAward(organizer, event.id, null, { name: "İkincilik", gameId: games[1].id })).rejects.toThrow(/yayınlandı/);
    expect(await db.emailOutbox.count({ where: { dedupeKey: { startsWith: "results-published:" } } })).toBe(2);
    await unpublishResults(organizer, event.id, { reason: "Ödül adında yazım hatası düzeltilecek" });
    expect(await getPublicResults(event.id)).toBeNull();
    await db.event.update({ where: { id: event.id }, data: { publicVoteEndsAt: new Date(Date.now() - 1000) } });
    await expect(castVote(visitor, games[0].id)).rejects.toThrow(/açık değil/);
  });

  it("sonuçlar planlanan zamanda tek kez yayınlanır; değerlendirme geri açılırsa yayın bekler", async () => {
    const { event, organizer, juryA, games } = await setup();
    await addDefaultCriteria(organizer, event.id);
    await setAssignment(organizer, event.id, { juryId: juryA.id, gameId: games[0].id, active: true });
    await expect(setResultsScheduled(organizer, event.id, true)).rejects.toThrow(/Sonuç açıklama/);
    const resultsAt = new Date(Date.now() + 30 * H);
    await db.event.update({ where: { id: event.id }, data: { resultsAt } });
    await expect(setResultsScheduled(organizer, event.id, true)).rejects.toThrow(/Tamamlanmamış 1/);
    const a = (await getMyJuryAssignments(juryA))[0];
    const crit = await db.evaluationCriterion.findMany({ where: { eventId: event.id } });
    const scores = Object.fromEntries(crit.map((c) => [c.id, 9]));
    await saveEvaluation(juryA, a.id, { scores, submit: true, version: 0 });
    await expect(setResultsScheduled(juryA, event.id, true)).rejects.toThrow(/bulunamadı/);
    await setResultsScheduled(organizer, event.id, true);
    expect(await publishDueResults()).toBe(0);

    const later = new Date(resultsAt.getTime() + 60_000);
    const evaluation = await db.evaluation.findFirstOrThrow({ where: { assignmentId: a.id } });
    await reopenEvaluation(organizer, evaluation.id, { reason: "Puanlar yeniden girilecek" });
    expect(await publishDueResults(later)).toBe(0);
    await db.evaluation.update({ where: { id: evaluation.id }, data: { status: "SUBMITTED", submittedAt: new Date() } });
    const runs = await Promise.all([publishDueResults(later), publishDueResults(later)]);
    expect(runs[0] + runs[1]).toBe(1);
    expect(await getPublicResults(event.id)).not.toBeNull();
    expect(await db.event.findUniqueOrThrow({ where: { id: event.id } })).toMatchObject({ resultsScheduled: false });
    expect(await db.auditLog.count({ where: { action: "results.published_scheduled", actorId: null } })).toBe(1);
  });

  it("toplu atamada yalnızca yeni ataması olan jüri üyesine e-posta gider", async () => {
    const { event, organizer, juryA, juryB, games } = await setup();
    await setAssignment(organizer, event.id, { juryId: juryB.id, gameId: games[0].id, active: true });
    expect((await assignAllJury(organizer, event.id)).created).toBe(2);
    const mails = await db.emailOutbox.findMany({ where: { dedupeKey: { startsWith: "jury-assigned-all:" } } });
    expect(mails.map((m) => m.to)).toEqual([juryA.email]);
  });
});
