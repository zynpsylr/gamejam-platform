import { toCsv } from "@/lib/csv";
import { eventCsvRoute } from "@/lib/export-route";
import { ADMISSION_STATUS_LABELS, APPLICATION_STATUS_LABELS, CATEGORY_LABELS, DECISION_LABELS, STUDENT_STATUS_LABELS } from "@/config/application-fields";
import { getRankingPage } from "@/modules/admissions/queries";

/** Asil/yedek listesi: bekleyen sıralama önerisi ve açıklanmış sonuçlar tek dosyada. */
export const GET = eventCsvRoute(async (actor, eventId) => {
  const { ranking, published } = await getRankingPage(actor, eventId);
  const pending = ranking.categories.flatMap((c) =>
    c.rows.map((r) => [CATEGORY_LABELS[c.category], "Öneri (açıklanmadı)", r.position ?? "", r.fullName, r.grade === 0 ? "Hazırlık" : r.grade, r.gpa.toFixed(2), r.score.total.toFixed(2), r.score.bonus, STUDENT_STATUS_LABELS[r.studentStatus], r.suggestion ? DECISION_LABELS[r.suggestion] : "Karar yok", r.reason, ""]),
  );
  const done = published.map((p) => [CATEGORY_LABELS[p.category], "Açıklandı", p.rankPosition ?? "", p.fullName, "", "", p.rankScore?.toString() ?? "", "", "", APPLICATION_STATUS_LABELS[p.status], "", p.admission ? ADMISSION_STATUS_LABELS[p.admission.status] : ""]);
  return {
    filename: "aday-siralamasi.csv",
    body: toCsv(["Kategori", "Durum", "Sıra", "Aday", "Sınıf", "GNO", "Puan", "Öncelik puanı", "Öğrencilik", "Sonuç/Öneri", "Gerekçe", "Katılım daveti"], [...pending, ...done]),
  };
});
