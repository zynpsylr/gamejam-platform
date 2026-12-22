import { z } from "zod";
import { getCurrentActor } from "@/lib/authorization";
import { getMediaFile } from "@/modules/media/queries";

/** Galeri fotoğrafı. Görünürlük kuralları getViewableItem'dadır; yetkisizse 404. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) return new Response("Bulunamadı", { status: 404 });
  try {
    const { bytes, isPublic } = await getMediaFile(await getCurrentActor(), parsed.data);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store" } });
  } catch {
    return new Response("Bulunamadı", { status: 404 });
  }
}
