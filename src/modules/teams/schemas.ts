import { z } from "zod";

const count = (max: number) => z.coerce.number().int("Tam sayı girin.").min(0, "Negatif olamaz.").max(max, `En fazla ${max}.`);
export const teamRulesSchema = z.object({ teamCount: count(200), programmersPerTeam: count(20), designersPerTeam: count(20) });
export const memberChangeSchema = z.object({
  userId: z.uuid(),
  /** Boş: üyeyi takımdan çıkar. */
  toTeamId: z.uuid().or(z.literal("")).default("").transform((v) => v || null),
  reason: z.string().trim().min(5, "Değişiklik gerekçesini yazın (en az 5 karakter).").max(500),
});
const optionalUrl = (host?: string) =>
  z.string().trim().max(500).default("").refine((v) => {
    if (!v) return true;
    try { const u = new URL(v); return u.protocol === "https:" && (!host || u.hostname === host); } catch { return false; }
  }, host ? `https://${host}/… biçiminde bir adres girin.` : "https:// ile başlayan geçerli bir adres girin.").transform((v) => v || null);
export const teamProfileSchema = z.object({
  name: z.string().trim().min(2, "Takım adı en az 2 karakter olmalı.").max(60),
  logoUrl: optionalUrl(),
  bio: z.string().trim().max(1000).default("").transform((v) => v || null),
  githubUrl: optionalUrl("github.com"),
  version: z.coerce.number().int().min(1),
});
