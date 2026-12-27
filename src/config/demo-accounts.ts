import type { Role } from "@/generated/prisma/enums";

/** Sentetik kişilerin alan adı. `.test` gerçek bir alan adı olamaz; bu adreslere e-posta gönderilmez (src/lib/mail.ts). */
export const SYNTHETIC_EMAIL_DOMAIN = "@kamp.test";

export type DemoRole = Exclude<Role, "APPLICANT">;

/** Giriş ekranındaki "Demo hesaplar" kutusu ve demo verisi (prisma/seed.ts) aynı listeyi kullanır. */
export const DEMO_ACCOUNTS = [
  { role: "SYSTEM_ADMIN", email: "yonetici.demo@kamp.test", name: "Demo Yönetici", label: "Yönetici", hint: "Bütün etkinlikler, kullanıcılar, raporlar" },
  { role: "ORGANIZER", email: "organizator.ayse@kamp.test", name: "Ayşe Organizatör", label: "Organizatör", hint: "Başvuru, takım, bütçe, sonuçlar" },
  { role: "INSTRUCTOR", email: "egitmen.deniz@kamp.test", name: "Deniz Eğitmen", label: "Eğitmen", hint: "Eğitim, yoklama, hakediş" },
  { role: "ASSISTANT_INSTRUCTOR", email: "yardimci.can@kamp.test", name: "Can Yardımcı Eğitmen", label: "Yardımcı eğitmen", hint: "Yoklama, destek talepleri" },
  { role: "JURY", email: "juri.ece@kamp.test", name: "Ece Jüri", label: "Jüri", hint: "Oyun değerlendirme" },
  { role: "PARTICIPANT", email: "katilimci1@kamp.test", name: "Elif Katılımcı", label: "Öğrenci", hint: "Takım, yaratıcı girdi, sertifika" },
] as const satisfies readonly { role: DemoRole; email: string; name: string; label: string; hint: string }[];

export const isDemoEmail = (email: string) => DEMO_ACCOUNTS.some((account) => account.email === email);
