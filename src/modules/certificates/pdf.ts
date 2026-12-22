import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, degrees, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";
import { env } from "@/lib/env";
import { formatDate } from "@/utils/format";

type CertificatePdfInput = {
  number: string; verifyCode: string; recipientName: string; title: string; body: string; eventName: string; issuedAt: Date;
  signatories: { name: string; title: string | null }[]; status: "VALID" | "REVOKED"; accent: string | null;
};

let fonts: Promise<[Buffer, Buffer]> | null = null;
function loadFonts() {
  fonts ??= Promise.all([readFile(path.join(process.cwd(), "assets/fonts/LiberationSans-Regular.ttf")), readFile(path.join(process.cwd(), "assets/fonts/LiberationSans-Bold.ttf"))]);
  return fonts;
}
function hexToRgb(hex: string | null) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? "");
  return m ? rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255) : rgb(0.04, 0.34, 0.72);
}
function wrap(text: string, width: number, size: number, measure: (t: string, s: number) => number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (measure(next, size) > width && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** A4 yatay sertifika. Doğrulama QR'ı ve adresi her belgede bulunur; iptal edilmiş belgede "İPTAL EDİLDİ" damgası basılır. */
export async function renderCertificatePdf(c: CertificatePdfInput) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`${c.title} · ${c.recipientName}`);
  doc.setSubject(c.eventName);
  doc.setProducer("BAÜN Oyun Geliştirme Kampı platformu");
  doc.setCreationDate(c.issuedAt);
  doc.setModificationDate(c.issuedAt);
  const [regularBytes, boldBytes] = await loadFonts();
  const regular = await doc.embedFont(regularBytes, { subset: true });
  const bold = await doc.embedFont(boldBytes, { subset: true });
  const page = doc.addPage([842, 595]);
  const { width, height } = page.getSize();
  const accent = hexToRgb(c.accent);
  const ink = rgb(0.08, 0.1, 0.16);
  page.drawRectangle({ x: 20, y: 20, width: width - 40, height: height - 40, borderColor: accent, borderWidth: 6 });
  page.drawRectangle({ x: 34, y: 34, width: width - 68, height: height - 68, borderColor: ink, borderWidth: 1 });
  for (const [x, y] of [[34, 34], [width - 46, 34], [34, height - 46], [width - 46, height - 46]]) page.drawRectangle({ x, y, width: 12, height: 12, color: accent });
  const center = (text: string, y: number, size: number, font = regular, color = ink) => page.drawText(text, { x: (width - font.widthOfTextAtSize(text, size)) / 2, y, size, font, color });
  center("BALIKESİR ÜNİVERSİTESİ", height - 90, 14, bold, accent);
  center(c.eventName, height - 112, 12);
  center(c.title.toLocaleUpperCase("tr-TR"), height - 175, 36, bold);
  center(c.recipientName, height - 245, 30, bold, accent);
  page.drawLine({ start: { x: width / 2 - 180, y: height - 255 }, end: { x: width / 2 + 180, y: height - 255 }, thickness: 1, color: ink });
  const lines = wrap(c.body, 560, 14, (t, s) => regular.widthOfTextAtSize(t, s));
  lines.forEach((line, i) => center(line, height - 290 - i * 20, 14));
  center(formatDate(c.issuedAt), 150, 11);
  c.signatories.slice(0, 2).forEach((s, i, all) => {
    const x = all.length === 1 ? width / 2 : i === 0 ? width / 2 - 170 : width / 2 + 170;
    page.drawLine({ start: { x: x - 90, y: 118 }, end: { x: x + 90, y: 118 }, thickness: 0.8, color: ink });
    page.drawText(s.name, { x: x - bold.widthOfTextAtSize(s.name, 11) / 2, y: 102, size: 11, font: bold, color: ink });
    if (s.title) page.drawText(s.title, { x: x - regular.widthOfTextAtSize(s.title, 9) / 2, y: 89, size: 9, font: regular, color: ink });
  });
  const verifyUrl = `${env().APP_URL}/verify/${c.verifyCode}`;
  const qr = await doc.embedPng(await QRCode.toBuffer(verifyUrl, { type: "png", margin: 1, width: 240, errorCorrectionLevel: "M" }));
  page.drawImage(qr, { x: width - 140, y: 52, width: 80, height: 80 });
  page.drawText(`Belge no: ${c.number}`, { x: 56, y: 70, size: 9, font: bold, color: ink });
  page.drawText(`Doğrulama: ${verifyUrl}`, { x: 56, y: 57, size: 8, font: regular, color: ink });
  if (c.status === "REVOKED") {
    page.drawText("İPTAL EDİLDİ", { x: 190, y: 250, size: 80, font: bold, color: rgb(0.8, 0.1, 0.1), opacity: 0.35, rotate: degrees(20) });
  }
  return doc.save();
}
