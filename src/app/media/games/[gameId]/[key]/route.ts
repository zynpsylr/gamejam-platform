import { z } from "zod";
import { getCurrentActor } from "@/lib/authorization";
import { getGameImage } from "@/modules/games/queries";

/** Oyun kapak/ekran görüntüsü. Yayınlanmamış oyunların görselleri yalnızca takım erişimi olanlara; yoksa 404. */
export async function GET(_request: Request, { params }: { params: Promise<{ gameId: string; key: string }> }) {
  const parsed = z.object({ gameId: z.uuid(), key: z.string().regex(/^[0-9a-f-]{36}\.webp$/) }).safeParse(await params);
  if (!parsed.success) return new Response("Bulunamadı", { status: 404 });
  try {
    const { bytes, isPublic } = await getGameImage(await getCurrentActor(), parsed.data.gameId, parsed.data.key);
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": isPublic ? "public, max-age=86400" : "private, no-store" },
    });
  } catch {
    return new Response("Bulunamadı", { status: 404 });
  }
}
