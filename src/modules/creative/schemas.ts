import { z } from "zod";

export const creativeFieldSchema = z.object({
  id: z.uuid().optional(),
  label: z.string().trim().min(2, "Alan adını girin.").max(60),
  type: z.enum(["TEXT", "COLOR", "SENTENCE"]),
  required: z.boolean().default(true),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(10),
});
export const DEFAULT_CREATIVE_FIELDS = [
  { label: "Kavram 1", type: "TEXT", sortOrder: 10 },
  { label: "Kavram 2", type: "TEXT", sortOrder: 20 },
  { label: "Renk 1", type: "COLOR", sortOrder: 30 },
  { label: "Renk 2", type: "COLOR", sortOrder: 40 },
  { label: "Cümle", type: "SENTENCE", sortOrder: 50 },
] as const;

export const HEX = /^#[0-9a-fA-F]{6}$/;
/** Tür bazlı değer doğrulaması (sunucuda alan tanımına göre uygulanır). */
export function validateCreativeValue(type: "TEXT" | "COLOR" | "SENTENCE", value: string): string | null {
  if (type === "COLOR") return HEX.test(value) ? null : "Rengi #RRGGBB biçiminde seçin.";
  if (type === "TEXT") return value.length >= 2 && value.length <= 40 ? null : "Kavram 2–40 karakter olmalı.";
  return value.length >= 5 && value.length <= 200 ? null : "Cümle 5–200 karakter olmalı.";
}
export const creativeInputsSchema = z.object({ values: z.record(z.uuid(), z.string().trim().max(200)) });
