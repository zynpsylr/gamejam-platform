import { z } from "zod";

const year = z.coerce.number().int().min(2000).max(2100).optional().catch(undefined);
/** Yıllık karşılaştırma filtresi (URL'den gelir; boş ve geçersiz değerler yok sayılır). */
export const yearRangeSchema = z.object({ from: year, to: year });
export type YearRange = z.infer<typeof yearRangeSchema>;
