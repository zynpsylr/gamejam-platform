import { z } from "zod";
import { requireActor } from "@/lib/authorization";
import { streamBytes } from "@/lib/stream";
import { downloadTranscript } from "@/modules/applications/service";
import { NotFoundError, UnauthorizedError } from "@/lib/errors";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; applicationId: string; fileId: string }> }) {
  try {
    const p = z.object({ id: z.uuid(), applicationId: z.uuid(), fileId: z.uuid() }).parse(await params);
    const bytes = await downloadTranscript(await requireActor(), p.id, p.applicationId, p.fileId);
    return new Response(streamBytes(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="transkript.pdf"', "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'" } });
  } catch (error) {
    return new Response(error instanceof UnauthorizedError ? "Giriş yapmalısınız." : "Dosya bulunamadı.", { status: error instanceof UnauthorizedError ? 401 : error instanceof NotFoundError || error instanceof z.ZodError ? 404 : 500, headers: { "Cache-Control": "no-store" } });
  }
}
