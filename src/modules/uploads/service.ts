import "server-only";
import { UPLOAD_URL, UPLOAD_URL_PREFIX } from "@/config/uploads";
import { db } from "@/lib/db";
import { discardImage, storeImage } from "@/lib/storage";

/** Görseli yeniden kodlayıp saklar ve kayda yazılacak adresi döner. */
export async function storeUpload(file: File, maxWidth: number) {
  return UPLOAD_URL_PREFIX + (await storeImage(file, maxWidth));
}

/**
 * Değiştirilen veya kaldırılan görselin dosyasını siler. Etkinlik kopyalanınca aynı görseli birden çok tema
 * gösterebilir; başka bir kayıt kullanıyorsa dosya korunur. https bağlantılarında bir şey yapmaz.
 */
export async function releaseUpload(url: string | null | undefined) {
  if (!url || !UPLOAD_URL.test(url)) return;
  const [users, themes, teams] = await Promise.all([
    db.user.count({ where: { image: url } }),
    db.eventTheme.count({ where: { OR: [{ logoUrl: url }, { coverImageUrl: url }, { mascotImageUrl: url }] } }),
    db.team.count({ where: { logoUrl: url } }),
  ]);
  if (users + themes + teams === 0) await discardImage(url.slice(UPLOAD_URL_PREFIX.length));
}
