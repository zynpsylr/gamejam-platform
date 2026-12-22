import { toCsv } from "@/lib/csv";
import { eventCsvRoute } from "@/lib/export-route";
import { getEventReport, reportRows } from "@/modules/reports/queries";

export const GET = eventCsvRoute(async (actor, eventId) => {
  const report = await getEventReport(actor, eventId);
  return { filename: `rapor-${report.event.year}.csv`, body: toCsv(["Bölüm", "Gösterge", "Değer"], reportRows(report)) };
});
