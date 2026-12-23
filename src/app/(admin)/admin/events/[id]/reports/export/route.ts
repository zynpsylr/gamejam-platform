import { eventExportRoute } from "@/lib/export-route";
import { getEventReport, reportRows } from "@/modules/reports/queries";

export const GET = eventExportRoute(async (actor, eventId) => {
  const report = await getEventReport(actor, eventId);
  return { filename: `rapor-${report.event.year}`, header: ["Bölüm", "Gösterge", "Değer"], rows: reportRows(report) };
});
