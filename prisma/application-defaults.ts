import type { PrismaClient } from "../src/generated/prisma/client";
import { DEFAULT_APPLICATION_FIELDS } from "../src/config/application-fields";

// Official academic unit lists, checked 2026-12-08. This is an initial catalog, not an OBS mirror.
const faculties = ["Burhaniye Uygulamalı Bilimler", "Fen-Edebiyat", "Güzel Sanatlar", "Hukuk", "İktisadi ve İdari Bilimler", "İlahiyat", "Mimarlık", "Mühendislik", "Necatibey Eğitim", "Sağlık Bilimleri", "Spor Bilimleri", "Tıp", "Turizm", "Veteriner"].map(n => n + " Fakültesi");
const schools = ["Edremit Sivil Havacılık Yüksekokulu", "Yabancı Diller Yüksekokulu", ...["Altınoluk", "Ayvalık", "Balıkesir", "Bigadiç", "Burhaniye", "Dursunbey", "Edremit", "Havran", "İvrindi Sağlık Hizmetleri", "Kepsut", "Savaştepe", "Sındırgı"].map(n => n + " Meslek Yüksekokulu")];
const departments: Record<string, string[]> = {
  "Mühendislik Fakültesi": ["Bilgisayar Mühendisliği", "Çevre Mühendisliği", "Elektrik-Elektronik Mühendisliği", "Endüstri Mühendisliği", "Gıda Mühendisliği", "İnşaat Mühendisliği", "Jeoloji Mühendisliği", "Makine Mühendisliği"],
  "Güzel Sanatlar Fakültesi": ["Baskı Sanatları", "Çizgi Film ve Animasyon", "Grafik Sanatlar", "Heykel", "Resim"],
};
export async function seedAcademicCatalog(db: PrismaClient) {
  for (const name of [...faculties, ...schools]) {
    const faculty = await db.faculty.upsert({ where: { name }, create: { name }, update: {} });
    for (const department of departments[name] ?? []) await db.department.upsert({ where: { facultyId_name: { facultyId: faculty.id, name: department } }, create: { facultyId: faculty.id, name: department }, update: {} });
  }
}
export async function seedApplicationForm(db: PrismaClient, eventId: string, isEnabled = false) {
  await db.applicationSettings.upsert({ where: { eventId }, create: { eventId, isEnabled }, update: {} });
  for (const field of DEFAULT_APPLICATION_FIELDS) await db.applicationFormField.upsert({ where: { eventId_key: { eventId, key: field.key } }, create: { eventId, ...field }, update: {} });
}
