import { connection } from "next/server";
import { requireActor } from "@/lib/authorization";
import { exportErrorResponse } from "@/lib/csv";
import { UnauthorizedError } from "@/lib/errors";
import { tableResponse } from "@/lib/export-route";
import { getYearlyComparison } from "@/modules/reports/queries";
import { yearRangeSchema } from "@/modules/reports/schemas";

export async function GET(request: Request) {
  await connection();
  try {
    const rows = await getYearlyComparison(await requireActor(), yearRangeSchema.parse(Object.fromEntries(new URL(request.url).searchParams)));
    return tableResponse(request, { filename: "yillik-karsilastirma", header: ["Yıl", "Etkinlik", "Başvuru", "Kabul", "Katılımcı", "Takım", "Teslim edilen oyun", "Eğitim saati", "Gider (TL)"], rows: rows.map((r) => [r.year, r.name, r.applications, r.accepted, r.participants, r.teams, r.games, r.trainingHours, r.expense]) });
  } catch (error) {
    return exportErrorResponse(error, { unauthorized: (e) => e instanceof UnauthorizedError, notFound: () => false });
  }
}
