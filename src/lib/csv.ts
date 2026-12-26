/** RFC 4180 CSV; Excel'in Türkçe karakterleri doğru açması için BOM eklenir. Formül enjeksiyonuna karşı =,+,-,@ ile başlayan hücreler kaçışlanır. */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (value: string | number | null | undefined) => {
    let text = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return /[";\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  return "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}

export function csvResponse(filename: string, body: string): Response {
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
}

/** Dışa aktarma rotalarında ortak hata yanıtı: yetkisiz erişim "bulunamadı" olarak döner. */
export function exportErrorResponse(error: unknown, kinds: { unauthorized: (e: unknown) => boolean; notFound: (e: unknown) => boolean }): Response {
  const status = kinds.unauthorized(error) ? 401 : kinds.notFound(error) ? 404 : 500;
  if (status === 500) console.error("[export] Beklenmeyen hata", error);
  return new Response(status === 401 ? "Giriş yapmalısınız." : status === 404 ? "Bulunamadı." : "Dışa aktarma başarısız.", { status, headers: { "Cache-Control": "no-store" } });
}
