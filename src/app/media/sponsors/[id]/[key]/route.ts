import { z } from "zod";
import { getSponsorLogo } from "@/modules/sponsors/queries";

/** Sponsor logosu: yalnızca etkin, herkese açık sponsor ve yayındaki/arşivlenmiş etkinlik için. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; key: string }> }) {
  const parsed = z.object({ id: z.uuid(), key: z.string().regex(/^[0-9a-f-]{36}\.webp$/) }).safeParse(await params);
  if (!parsed.success) return new Response("Bulunamadı", { status: 404 });
  try {
    const bytes = await getSponsorLogo(parsed.data.id, parsed.data.key);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "public, max-age=86400" } });
  } catch {
    return new Response("Bulunamadı", { status: 404 });
  }
}
