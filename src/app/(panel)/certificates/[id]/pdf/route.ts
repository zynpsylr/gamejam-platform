import { z } from "zod";
import { requireActor } from "@/lib/authorization";
import { NotFoundError, UnauthorizedError } from "@/lib/errors";
import { getCertificatePdf } from "@/modules/certificates/queries";

/** Sertifika PDF'i: belge sahibi veya etkinlik organizatörü. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = z.uuid().parse((await params).id);
    const { bytes, filename } = await getCertificatePdf(await requireActor(), id);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof UnauthorizedError) return new Response("Giriş yapmalısınız.", { status: 401 });
    if (error instanceof NotFoundError || error instanceof z.ZodError) return new Response("Bulunamadı", { status: 404 });
    console.error("[certificate] PDF üretilemedi");
    return new Response("Belge üretilemedi.", { status: 500 });
  }
}
