import { z } from "zod";
import { requireActor } from "@/lib/authorization";
import { streamBytes } from "@/lib/stream";
import { getMaterialFile } from "@/modules/trainings/queries";

/** Eğitim materyali dosyası: yalnızca eğitime erişebilen kullanıcıya ve her zaman indirme olarak. Yetkisizse 404. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) return new Response("Bulunamadı", { status: 404 });
  try {
    const file = await getMaterialFile(await requireActor(), parsed.data);
    return new Response(streamBytes(file.bytes), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Bulunamadı", { status: 404 });
  }
}
