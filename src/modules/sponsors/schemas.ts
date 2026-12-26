import { z } from "zod";
import { parseLocalDateTime } from "@/utils/datetime";

/** Türkçe veya noktalı tutarı ("1.250,50", "4.500", "1250.50", "1250") ondalık noktalı metne çevirir; Decimal'e kayıpsız aktarılır. */
export function normalizeMoney(value: string) {
  const v = value.replace(/\s/g, "");
  if (v.includes(",")) return v.replace(/\./g, "").replace(",", ".");
  if (/^\d{1,3}(?:\.\d{3})+$/.test(v)) return v.replace(/\./g, "");
  return v;
}
export const money = (message = "Tutarı en fazla iki ondalıkla girin (ör. 1250,00).") =>
  z.string().trim().transform(normalizeMoney).pipe(z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/, message));
const optionalMoney = z.string().trim().default("").transform((v) => v || null).pipe(money().nullable());
const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);

export const CONTRIBUTION_LABELS = { CASH: "Nakdi", IN_KIND: "Ayni", BOTH: "Nakdi ve ayni" } as const;
export const BUDGET_KIND_LABELS = { INCOME: "Gelir", EXPENSE: "Gider" } as const;

export const sponsorSchema = z
  .object({
    name: z.string().trim().min(2, "Sponsor adını girin.").max(120),
    tier: text(60),
    websiteUrl: text(300).pipe(z.url({ protocol: /^https$/, message: "Web adresi https:// ile başlamalı." }).nullable()),
    contribution: z.enum(["CASH", "IN_KIND", "BOTH"]),
    cashAmount: optionalMoney,
    inKindDescription: text(500),
    isPublic: z.boolean().default(true),
    isActive: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(1000).default(100),
    version: z.coerce.number().int().min(0).default(0),
  })
  .refine((v) => v.contribution === "IN_KIND" || v.cashAmount !== null, { path: ["cashAmount"], message: "Nakdi destek tutarını girin." })
  .refine((v) => v.contribution === "CASH" || !!v.inKindDescription, { path: ["inKindDescription"], message: "Ayni desteği açıklayın." });

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Kategori adını girin.").max(80),
  kind: z.enum(["INCOME", "EXPENSE"]),
  plannedAmount: z.string().trim().default("0").transform((v) => v || "0").pipe(money()),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(100),
  version: z.coerce.number().int().min(0).default(0),
});

export const transactionSchema = z.object({
  categoryId: z.uuid("Kategori seçin."),
  sponsorId: z.uuid().or(z.literal("")).default("").transform((v) => v || null),
  amount: money().refine((v) => Number(v) > 0, "Tutar sıfırdan büyük olmalı."),
  occurredAt: z.string().trim().transform((value, ctx) => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseLocalDateTime(value + "T12:00") : null;
    if (!date) { ctx.addIssue({ code: "custom", message: "Geçerli bir tarih girin." }); return z.NEVER; }
    return date;
  }),
  description: z.string().trim().min(3, "Açıklama girin.").max(300),
  reference: text(100),
});
export const voidSchema = z.object({ reason: z.string().trim().min(5, "İptal gerekçesini yazın.").max(300) });

export const DEFAULT_CATEGORIES = [
  { name: "Sponsor desteği", kind: "INCOME", sortOrder: 10 },
  { name: "Üniversite katkısı", kind: "INCOME", sortOrder: 20 },
  { name: "Yemek ve ikram", kind: "EXPENSE", sortOrder: 10 },
  { name: "Ödüller", kind: "EXPENSE", sortOrder: 20 },
  { name: "Basılı materyal ve tanıtım", kind: "EXPENSE", sortOrder: 30 },
  { name: "Ekipman ve kira", kind: "EXPENSE", sortOrder: 40 },
] as const;
