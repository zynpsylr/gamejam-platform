import { z } from "zod";
import { money } from "@/modules/sponsors/schemas";
import { parseLocalDateTime } from "@/utils/datetime";

const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);
const optionalUuid = z.uuid().or(z.literal("")).default("").transform((v) => v || null);
const optionalDate = z.string().trim().default("").transform((value, ctx) => {
  if (!value) return null;
  const date = parseLocalDateTime(value);
  if (!date) { ctx.addIssue({ code: "custom", message: "Geçerli bir tarih girin." }); return z.NEVER; }
  return date;
});
const requiredDate = z.string().trim().transform((value, ctx) => {
  const date = value ? parseLocalDateTime(value) : null;
  if (!date) { ctx.addIssue({ code: "custom", message: "Tarih ve saati girin." }); return z.NEVER; }
  return date;
});

export const MEAL_LABELS = { BREAKFAST: "Kahvaltı", LUNCH: "Öğle yemeği", DINNER: "Akşam yemeği", SNACK: "Ara ikram" } as const;
export const CATERING_STATUS_LABELS = { PLANNED: "Planlandı", CONFIRMED: "Onaylandı", CANCELLED: "İptal" } as const;
export const ORG_TASK_STATUS_LABELS = { TODO: "Yapılacak", IN_PROGRESS: "Sürüyor", DONE: "Tamamlandı", CANCELLED: "İptal" } as const;
export const ORG_TASK_PRIORITY_LABELS = { LOW: "Düşük", NORMAL: "Normal", HIGH: "Yüksek" } as const;

export const equipmentSchema = z.object({
  name: z.string().trim().min(2, "Ekipman adını girin.").max(120),
  category: z.string().trim().min(2, "Kategori girin.").max(60),
  serialNumber: text(80),
  quantity: z.coerce.number().int("Adedi tam sayı girin.").min(0).max(10_000),
  notes: text(500),
  isActive: z.boolean().default(true),
  version: z.coerce.number().int().min(0).default(0),
});

export const allocationSchema = z
  .object({
    equipmentId: z.uuid("Ekipman seçin."),
    teamId: optionalUuid,
    holderId: optionalUuid,
    quantity: z.coerce.number().int().min(1, "En az 1 adet girin.").max(10_000),
    dueAt: optionalDate,
    note: text(300),
  })
  .refine((v) => !(v.teamId && v.holderId), { path: ["holderId"], message: "Takım veya kişi seçin; ikisini birden değil." });

export const workspaceSchema = z.object({ teamId: z.uuid("Takım seçin."), location: z.string().trim().max(120).default(""), notes: text(300) });

export const cateringSchema = z.object({
  meal: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]),
  servesAt: requiredDate,
  menu: z.string().trim().min(3, "Menüyü yazın.").max(500),
  headcount: z.coerce.number().int().min(1, "Kişi sayısı en az 1 olmalı.").max(5000),
  vendor: text(120),
  estimatedCost: z.string().trim().default("").transform((v) => v || null).pipe(money().nullable()),
  notes: text(500),
  status: z.enum(["PLANNED", "CONFIRMED", "CANCELLED"]).default("PLANNED"),
  version: z.coerce.number().int().min(0).default(0),
});

export const orgTaskSchema = z.object({
  title: z.string().trim().min(3, "Görev başlığını girin.").max(150),
  description: text(2000),
  assigneeId: optionalUuid,
  dueAt: optionalDate,
  priority: z.enum(["LOW", "NORMAL", "HIGH"]).default("NORMAL"),
  version: z.coerce.number().int().min(0).default(0),
});
export const orgTaskStatusSchema = z.object({ status: z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED"]), version: z.coerce.number().int().min(0) });
