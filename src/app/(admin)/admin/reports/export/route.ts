import { connection } from "next/server";
import { requireActor } from "@/lib/authorization";
import { csvResponse, exportErrorResponse, toCsv } from "@/lib/csv";
import { UnauthorizedError } from "@/lib/errors";
import { getYearlyComparison } from "@/modules/reports/queries";

export async function GET() {
  await connection();
  try {
    const rows = await getYearlyComparison(await requireActor());
    return csvResponse("yillik-karsilastirma.csv", toCsv(["Yıl", "Etkinlik", "Başvuru", "Kabul", "Katılımcı", "Takım", "Teslim edilen oyun", "Eğitim saati", "Gider (TL)"], rows.map((r) => [r.year, r.name, r.applications, r.accepted, r.participants, r.teams, r.games, r.trainingHours, r.expense])));
  } catch (error) {
    return exportErrorResponse(error, { unauthorized: (e) => e instanceof UnauthorizedError, notFound: () => false });
  }
}
