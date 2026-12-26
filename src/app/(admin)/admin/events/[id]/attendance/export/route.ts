import { eventExportRoute } from "@/lib/export-route";
import { getEventAttendanceReport } from "@/modules/attendance/queries";

export const GET = eventExportRoute(async (actor, eventId) => {
  const { rows } = await getEventAttendanceReport(actor, eventId);
  return {
    filename: "devam-raporu",
    header: ["Katılımcı", "E-posta", "Gerçekleşen oturum", "Katıldı", "Geç", "Mazeretli", "Katılmadı", "Devam oranı (%)", "Koşulu sağlıyor"],
    rows: rows.map((r) => [r.name, r.email, r.summary.held, r.summary.present, r.summary.late, r.summary.excused, r.summary.absent, r.summary.rate ?? "", r.warning ? "Hayır" : "Evet"]),
  };
});
