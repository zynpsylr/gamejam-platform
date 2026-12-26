import { z } from "zod";
import { requireActor } from "@/lib/authorization";
import { exportErrorResponse } from "@/lib/csv";
import { NotFoundError, UnauthorizedError } from "@/lib/errors";
import { renderReportPdf } from "@/modules/reports/pdf";
import { getEventReport } from "@/modules/reports/queries";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = z.object({ id: z.uuid() }).parse(await params);
    const report = await getEventReport(await requireActor(), id);
    const bytes = await renderReportPdf(report);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="rapor-${report.event.year}.pdf"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    return exportErrorResponse(error, { unauthorized: (e) => e instanceof UnauthorizedError, notFound: (e) => e instanceof NotFoundError || e instanceof z.ZodError });
  }
}
