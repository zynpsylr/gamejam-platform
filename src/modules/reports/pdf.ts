import "server-only";
import { SITE_NAME } from "@/config/site";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { loadPdfFonts } from "@/lib/pdf";
import { formatDateTime } from "@/utils/format";
import type { EventReport } from "./queries";
import { reportRows } from "./queries";

/** A4 dikey rapor özeti: bölüm, gösterge, değer tablosu. Sayfa taşarsa yeni sayfa açılır. */
export async function renderReportPdf(report: EventReport, generatedAt = new Date()) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regularBytes, boldBytes] = await loadPdfFonts();
  const regular = await doc.embedFont(regularBytes, { subset: true });
  const bold = await doc.embedFont(boldBytes, { subset: true });
  const ink = rgb(0.06, 0.1, 0.2);
  const muted = rgb(0.38, 0.44, 0.55);
  let page = doc.addPage([595.28, 841.89]);
  let y = 790;
  const header = () => {
    page.drawText(`Balıkesir Üniversitesi · ${SITE_NAME}`, { x: 50, y, size: 9, font: regular, color: muted });
    y -= 26;
  };
  header();
  page.drawText(report.event.name + " — Rapor özeti", { x: 50, y, size: 18, font: bold, color: ink });
  y -= 18;
  page.drawText("Oluşturulma: " + formatDateTime(generatedAt), { x: 50, y, size: 9, font: regular, color: muted });
  y -= 24;
  let section = "";
  for (const [group, label, value] of reportRows(report)) {
    if (y < 60) { page = doc.addPage([595.28, 841.89]); y = 790; header(); }
    if (group !== section) {
      section = group;
      y -= 6;
      page.drawText(group, { x: 50, y, size: 11, font: bold, color: ink });
      y -= 4;
      page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 0.5, color: muted });
      y -= 14;
    }
    page.drawText(label, { x: 60, y, size: 10, font: regular, color: ink });
    page.drawText(value, { x: 545 - regular.widthOfTextAtSize(value, 10), y, size: 10, font: regular, color: ink });
    y -= 15;
  }
  return doc.save();
}
