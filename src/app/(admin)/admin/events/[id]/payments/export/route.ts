import { eventExportRoute } from "@/lib/export-route";
import { PAYMENT_STATUS_LABELS } from "@/config/training";
import { exportEventPayments } from "@/modules/payments/queries";
import { formatDateTime } from "@/utils/format";

export const GET = eventExportRoute(async (actor, eventId) => {
  const { payments } = await exportEventPayments(actor, eventId);
  return {
    filename: "hakedisler",
    header: ["Eğitmen", "Eğitim", "Eğitim tarihi", "Onaylı süre (dk)", "Saatlik ücret (TL)", "Hakediş (TL)", "Durum", "Ödeme tarihi", "Açıklama"],
    rows: payments.map((p) => [p.user.name, p.training.title, formatDateTime(p.training.startsAt), p.minutes, p.hourlyRate.toFixed(2), p.amount.toFixed(2), PAYMENT_STATUS_LABELS[p.status], p.paidAt ? formatDateTime(p.paidAt) : "", p.note]),
  };
});
