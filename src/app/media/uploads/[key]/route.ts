import { getCurrentActor } from "@/lib/authorization";
import { getUploadedImage } from "@/modules/uploads/queries";

/** Yüklenen profil ve etkinlik görselleri. Görünürlük kuralları getUploadedImage'dadır; yetkisizse 404. */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    const { bytes, isPublic } = await getUploadedImage(await getCurrentActor(), (await params).key);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store" } });
  } catch {
    return new Response("Bulunamadı", { status: 404 });
  }
}
