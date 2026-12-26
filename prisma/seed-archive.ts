/**
 * Arşivlenmiş 2025 etkinliğinin tam içeriği: ek takımlar ve harici sayfaya bağlanan oyunları (Unity, Godot), jüri puanları, ödüller, halk oyları, eğitim programı,
 * yarışma teması, sponsorlar ve galeri. Kişiler ve kurumlar kurgusaldır. Tekrar çalıştırılabilir (2. takım varsa dokunmaz).
 */
import { createHash, randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "../src/generated/prisma/client";

const storageDir = (...parts: string[]) => path.join(path.resolve(process.env.STORAGE_DIR ?? "storage"), ...parts);

/** Depodaki örnek bir görseli küçültüp uygulamanın dosya deposuna yazar. `stableKey`: anahtar içerikten türetilir; aynı görsel yeniden yazılınca aynı kalır. */
async function storeImage(source: string, width: number, height: number, stableKey = false) {
  const { default: sharp } = await import("sharp");
  const data = await sharp(source).resize(width, height, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
  const hash = createHash("sha256").update(data).digest("hex");
  const key = (stableKey ? hash.replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/, "$1-$2-4$3-8$4-$5") : randomUUID()) + ".webp";
  await mkdir(storageDir("images"), { recursive: true });
  await writeFile(storageDir("images", key), data);
  return { key, size: data.length };
}

/** Galeri için örnek görsel: projenin kendi piksel çizimlerinden biri (gerçek kişi fotoğrafı kullanılmaz). */
export const writeArtworkPhoto = (file: string) => storeImage(path.join(import.meta.dirname, "..", "public", "images", file), 1200, 900);
/** Örnek oyunların kapakları: ilk oyununki kendi ekran görüntüsü, harici bağlantılı örneklerinki oyunun içeriğini gösteren, bu proje için çizilmiş piksel sahnelerdir. */
const writeGameCover = (name: string) => storeImage(path.join(import.meta.dirname, "demo-covers", name + ".webp"), 1280, 720, true);

const ENTRIES = [
  {
    team: "Gece Bekçileri", bio: "Karanlıktan korkmayan üç kişilik ekip.", people: [["Umut Demo", "PROGRAMMER", "Oynanış programlama"], ["Yaprak Demo", "DESIGNER", "Çizim ve arayüz"], ["Sarp Demo", "PROGRAMMER", "Bölüm tasarımı, ses"]],
    slug: "golge-gecidi", title: "Gölge Geçidi", engine: "Unity", technologies: ["C#", "Aseprite"], genre: "Bulmaca", summary: "Taşları doğru sırayla yakıp karanlık geçidi aydınlat.", description: "Durmuş bir saatin içindeki geçitte her taş komşularını da etkiler. Bütün taşları aynı anda yakmayı başar; her bölüm biraz daha karışır.\n\nÖrnek kayıttır; oyun bağlantısı gerçek bir oyuna gitmez.",
    controls: "Ok tuşları: seç · Boşluk/Enter: bas · R: bölümü yeniden başlat", scores: [[8, 9, 9, 8, 8], [8, 9, 8, 9, 8], [9, 8, 9, 8, 7]],
  },
  {
    team: "Ahşap Kule", bio: "Basit fikir, sağlam denge.", people: [["Efe Demo", "PROGRAMMER", "Fizik ve kontroller"], ["Nil Demo", "DESIGNER", "Görsel tasarım"], ["Toprak Demo", "PROGRAMMER", "Oyun döngüsü"]],
    slug: "kopru-ustasi", title: "Köprü Ustası", engine: "Godot", technologies: ["GDScript", "Blender"], genre: "Arcade", summary: "Kalasları tam zamanında bırak, köprünün kulesini göğe yükselt.", description: "Saat durmadan önce köprüyü bitirmen gerekiyor. Kaçırdığın her santim kalası kısaltır; dikkatin dağılırsa kule çöker.\n\nÖrnek kayıttır; oyun bağlantısı gerçek bir oyuna gitmez.",
    controls: "Boşluk: kalası bırak", scores: [[8, 7, 7, 7, 9], [7, 7, 7, 8, 9], [8, 6, 7, 7, 8]],
  },
  {
    team: "Uçan Zarflar", bio: "Rüzgârın götürdüğü yere mektup taşır.", people: [["Alya Demo", "PROGRAMMER", "Oynanış programlama"], ["Çınar Demo", "DESIGNER", "Karakter ve animasyon"], ["Mina Demo", "PROGRAMMER", "Bölüm programlama, ses"]],
    slug: "ruzgar-postasi", title: "Rüzgâr Postası", engine: "Unity", technologies: ["C#", "Photoshop", "FMOD"], genre: "Aksiyon", summary: "Posta kuşuyla kulelerin arasından süzül, mektupları yetiştir.", description: "Zaman durduğunda yalnızca rüzgâr esmeye devam eder. Kulelerin arasından geçerek kasabanın mektuplarını topla.\n\nÖrnek kayıttır; oyun bağlantısı gerçek bir oyuna gitmez.",
    controls: "Boşluk veya yukarı ok: yüksel", scores: [[7, 8, 7, 9, 7], [8, 7, 6, 9, 7], [7, 8, 7, 9, 6]],
  },
] as const;

/** Gerçek bir kişinin itch.io sayfasına gitmemek için örnek amaçlı ayrılmış example.com adresi kullanılır. */
const exampleUrl = (slug: string) => `https://example.com/itch-io/${slug}`;
const gameDetails = (e: (typeof ENTRIES)[number]) => ({ summary: e.summary, description: e.description, controls: e.controls, engine: e.engine, technologies: [...e.technologies] });

/**
 * Önceden doldurulmuş veritabanını günceller: eski seed'in sitede oynanan küçük HTML5 oyunlarını harici bağlantıya çevirir,
 * harici bağlantılı örnek oyunların kapağını depodaki güncel çizimle değiştirir.
 */
async function updateSeededGames(db: PrismaClient, eventId: string) {
  // Takımlar 2 programcı + 1 tasarımcıdır; eski seed Uçan Zarflar'ı 1 + 2 kuruyordu.
  const mina = { eventId, user: { email: "arsiv.uye9@kamp.test" }, category: "DESIGNER" as const };
  await db.teamMember.updateMany({ where: mina, data: { category: "PROGRAMMER", gameRole: "Bölüm programlama, ses" } });
  await db.eventMembership.updateMany({ where: { ...mina, role: "PARTICIPANT" }, data: { category: "PROGRAMMER" } });
  for (const entry of ENTRIES) {
    const game = await db.game.findFirst({ where: { eventId, title: entry.title }, select: { id: true, engine: true, coverKey: true, finalVersionId: true } });
    if (!game?.finalVersionId) continue;
    const cover = await writeGameCover(entry.slug);
    if (game.coverKey !== cover.key) await db.game.update({ where: { id: game.id }, data: { coverKey: cover.key } });
    if (game.engine !== "HTML5 Canvas") continue;
    await db.$transaction([
      db.gameVersion.update({ where: { id: game.finalVersionId }, data: { entryPath: null, checksum: null, fileCount: 0, totalBytes: 0, archiveBytes: 0, externalUrl: exampleUrl(entry.slug) } }),
      db.game.update({ where: { id: game.id }, data: gameDetails(entry) }),
    ]);
    await rm(storageDir("games", game.finalVersionId), { recursive: true, force: true });
  }
}

type Input = { eventId: string; organizerId: string; instructorId: string; assistantId: string; juryIds: string[]; at: (days: number, hourUtc?: number) => Date };

export async function seedArchiveContent(db: PrismaClient, { eventId, organizerId, instructorId, assistantId, juryIds, at }: Input) {
  if (await db.team.findFirst({ where: { eventId, number: 2 }, select: { id: true } })) return updateSeededGames(db, eventId);
  const criteria = await db.evaluationCriterion.findMany({ where: { eventId }, orderBy: { sortOrder: "asc" }, select: { id: true } });
  const score = async (gameId: string, versionId: string, juryId: string, values: readonly number[], comment: string) => {
    const assignment = await db.juryAssignment.create({ data: { eventId, juryId, gameId } });
    await db.evaluation.create({ data: { assignmentId: assignment.id, gameVersionId: versionId, status: "SUBMITTED", submittedAt: at(-381, 15), comment, scores: { create: criteria.map((c, i) => ({ criterionId: c.id, score: values[i] })) } } });
  };

  // İlk takımın (Kum Saati) oyunu ana seed'de oluşturulur; burada tür, görevler, kapak ve eksik jüri puanları eklenir.
  const first = await db.game.findFirstOrThrow({ where: { eventId, team: { number: 1 } }, select: { id: true, teamId: true, finalVersionId: true } });
  const cover = await writeGameCover("kum-saati-feneri");
  await db.game.update({ where: { id: first.id }, data: { genre: "Arcade", coverKey: cover.key } });
  for (const [category, gameRole] of [["PROGRAMMER", "Oynanış programlama"], ["DESIGNER", "Çizim, ışık ve ses"]] as const) await db.teamMember.updateMany({ where: { teamId: first.teamId, category }, data: { gameRole } });
  await db.teamMember.updateMany({ where: { teamId: first.teamId, user: { email: "katilimci5@kamp.test" } }, data: { gameRole: "Bölüm tasarımı" } });
  await score(first.id, first.finalVersionId!, juryIds[1], [9, 9, 8, 8, 9], "Işık ve zorluk birlikte büyüyor; denge çok iyi.");
  await score(first.id, first.finalVersionId!, juryIds[2], [9, 9, 9, 8, 8], "Temayı mekaniğin içine yerleştirmiş.");

  const games: string[] = [first.id];
  const people: { id: string; gameIndex: number }[] = [];
  for (const [i, entry] of ENTRIES.entries()) {
    const members = [];
    for (const [k, [name, category, gameRole]] of entry.people.entries()) {
      // Bu kişilerin şifresi yoktur; yalnızca arşiv kayıtlarını doldururlar, giriş yapamazlar.
      const user = await db.user.upsert({ where: { email: `arsiv.uye${i * 3 + k + 1}@kamp.test` }, update: { name }, create: { email: `arsiv.uye${i * 3 + k + 1}@kamp.test`, name } });
      await db.eventMembership.upsert({ where: { eventId_userId_role: { eventId, userId: user.id, role: "PARTICIPANT" } }, update: {}, create: { eventId, userId: user.id, role: "PARTICIPANT", category } });
      members.push({ eventId, userId: user.id, category, gameRole, changedById: organizerId, joinedAt: at(-386) });
      people.push({ id: user.id, gameIndex: i + 1 });
    }
    const team = await db.team.create({ data: { eventId, number: i + 2, name: entry.team, bio: entry.bio, members: { create: members } } });
    const image = await writeGameCover(entry.slug);
    const game = await db.game.create({ data: { eventId, teamId: team.id, title: entry.title, genre: entry.genre, coverKey: image.key, ...gameDetails(entry) } });
    const version = await db.gameVersion.create({ data: { gameId: game.id, number: 1, notes: "Game Jam teslimi", externalUrl: exampleUrl(entry.slug), createdById: members[0].userId, createdAt: at(-384) } });
    await db.game.update({ where: { id: game.id }, data: { finalVersionId: version.id, submittedAt: at(-383, 6), submittedById: members[0].userId, publishStatus: "APPROVED", publishedAt: at(-382, 7 + i), reviewedById: organizerId } });
    for (const [j, values] of entry.scores.entries()) await score(game.id, version.id, juryIds[j], values, "Süreye göre tamamlanmış, oynanabilir bir prototip.");
    games.push(game.id);
  }

  await db.award.createMany({ data: [
    { eventId, name: "İkincilik", description: "Jüri puanı en yüksek ikinci oyun", sortOrder: 20, gameId: games[1] },
    { eventId, name: "Üçüncülük", description: "Jüri puanı en yüksek üçüncü oyun", sortOrder: 30, gameId: games[3] },
    { eventId, name: "En iyi görsel tasarım", description: "“Görsel ve ses” ölçütünde en yüksek ortalama", sortOrder: 40, gameId: games[3] },
    { eventId, name: "En iyi teknik uygulama", description: "“Teknik uygulama” ölçütünde en yüksek ortalama", sortOrder: 50, gameId: games[2] },
  ] });
  // Kimse kendi takımının oyununa oy vermez. Halkın favorisi jüri birincisinden farklı bir oyundur.
  for (const p of people) await db.publicVote.create({ data: { eventId, userId: p.id, gameId: games[p.gameIndex === 3 ? 0 : 3] } });

  await db.competition.create({ data: { eventId, theme: "Zaman Durduğunda", themeDescription: "Saatler durduğunda ne hareket etmeye devam eder?", rules: "Oyun 48 saat içinde geliştirilir.\nHazır varlıklar lisansına uygun kullanılır ve belirtilir.", themeRevealAt: at(-385), revealNotifiedAt: at(-385) } });
  await db.event.update({ where: { id: eventId }, data: { trainingStartsAt: at(-400), trainingEndsAt: at(-387), creativeInputDeadline: at(-387, 15) } });
  for (const [day, title, description] of [[-399, "Oyun tasarımına giriş", "Oyun döngüsü, hedef ve geri bildirim."], [-396, "HTML5 Canvas ile oyun programlama", "Çizim, girdi ve çarpışma."], [-392, "Piksel sanat atölyesi", "Palet, karakter ve animasyon."], [-388, "Game Jam hazırlığı", "Kapsam belirleme ve teslim provası."]] as const) {
    await db.training.create({ data: { eventId, title, description, location: "Lab 1", status: "COMPLETED", startsAt: at(day, 7), endsAt: at(day, 10), instructors: { create: [{ userId: instructorId, role: "INSTRUCTOR" }, { userId: assistantId, role: "ASSISTANT_INSTRUCTOR" }] } } });
  }
  await db.sponsor.createMany({ data: [
    { eventId, name: "Ege Kod Atölyesi (demo)", tier: "Ana sponsor", contribution: "CASH", cashAmount: "8000", sortOrder: 10 },
    { eventId, name: "Körfez Oyun Kafe (demo)", tier: "Destekçi", contribution: "IN_KIND", inKindDescription: "Kazanan takıma etkinlik alanı", sortOrder: 20 },
  ] });
  const album = await db.mediaAlbum.create({ data: { eventId, title: "2025 Game Jam", visibility: "PUBLIC", sortOrder: 10 } });
  for (const [i, [caption, file]] of ([["Takımlar prototip üzerinde çalışırken", "campus-desk.webp"], ["Gece yarısı yerleşke", "campus-valley.webp"], ["Ödül töreni akşamı", "campus-tower.webp"]] as const).entries()) {
    const image = await writeArtworkPhoto(file);
    const createdAt = at([-384, -383, -380][i], 14);
    await db.mediaItem.create({ data: { eventId, albumId: album.id, uploaderId: organizerId, storageKey: image.key, sizeBytes: image.size, caption, visibility: "PUBLIC", status: "APPROVED", moderatedAt: createdAt, createdAt } });
  }
}
