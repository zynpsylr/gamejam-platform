import { z } from "zod";

const name = z.string().trim().min(2, "Ad soyad en az 2 karakter olmalı.").max(120);

export const createUserSchema = z.object({
  name,
  email: z.email("Geçerli bir e-posta girin.").transform((value) => value.trim().toLowerCase()),
  isSystemAdmin: z.boolean().default(false),
});
export type CreateUserInput = z.input<typeof createUserSchema>;

export const updateUserSchema = z.object({ name });
export type UpdateUserInput = z.input<typeof updateUserSchema>;

export const userListFilterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  status: z.enum(["active", "inactive"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type UserListFilter = z.infer<typeof userListFilterSchema>;

const optionalUrl = (host?: string) =>
  z.string().trim().max(500).default("").refine((v) => {
    if (!v) return true;
    try { const url = new URL(v); return url.protocol === "https:" && (!host || url.hostname === host); } catch { return false; }
  }, host ? `https://${host}/… biçiminde bir adres girin.` : "https:// ile başlayan geçerli bir adres girin.").transform((v) => v || null);

/** Kullanıcının kendi profil bilgileri (e-posta ve roller burada değişmez). */
export const profileSchema = z.object({
  name,
  phone: z.string().trim().max(24).default("").refine((v) => !v || /^\+?[\d\s()-]{10,24}$/.test(v), "Geçerli bir telefon numarası girin.").transform((v) => v || null),
  image: optionalUrl(),
  githubUrl: optionalUrl("github.com"),
  portfolioUrl: optionalUrl(),
  bio: z.string().trim().max(1000).default("").transform((v) => v || null),
});
export type ProfileInput = z.input<typeof profileSchema>;

export const passwordChangeSchema = z
  .object({ currentPassword: z.string().min(1, "Mevcut şifrenizi girin.").max(128), newPassword: z.string().min(10, "Yeni şifre en az 10 karakter olmalı.").max(128), confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "Şifreler eşleşmiyor." })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ["newPassword"], message: "Yeni şifre mevcut şifreden farklı olmalı." });
export type PasswordChangeInput = z.input<typeof passwordChangeSchema>;
