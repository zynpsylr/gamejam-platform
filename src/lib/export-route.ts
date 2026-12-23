import "server-only";
import { z } from "zod";
import { requireActor, type Actor } from "@/lib/authorization";
import { csvResponse, exportErrorResponse, toCsv } from "@/lib/csv";
import { NotFoundError, UnauthorizedError } from "@/lib/errors";
import { toXlsx, type Cell } from "@/lib/xlsx";

/** Dışa aktarılacak tablo; dosya adı uzantısızdır. */
export type ExportTable = { filename: string; header: string[]; rows: Cell[][] };

/** `?format=xlsx` Excel dosyası, aksi halde CSV. */
export function tableResponse(request: Request, table: ExportTable): Response {
  if (new URL(request.url).searchParams.get("format") !== "xlsx") return csvResponse(table.filename + ".csv", toCsv(table.header, table.rows));
  return new Response(new Uint8Array(toXlsx(table.header, table.rows)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${table.filename}.xlsx"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Etkinlik bazlı CSV/Excel dışa aktarma rotası: oturum ve parametre doğrulaması tek yerde. */
export function eventExportRoute(build: (actor: Actor, eventId: string) => Promise<ExportTable>) {
  return async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
      const { id } = z.object({ id: z.uuid() }).parse(await params);
      return tableResponse(request, await build(await requireActor(), id));
    } catch (error) {
      return exportErrorResponse(error, { unauthorized: (e) => e instanceof UnauthorizedError, notFound: (e) => e instanceof NotFoundError || e instanceof z.ZodError });
    }
  };
}
