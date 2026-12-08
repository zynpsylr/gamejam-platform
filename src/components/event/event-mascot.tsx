import { Mascot } from "@/components/brand/mascot";
import { cn } from "@/utils/cn";

/**
 * Etkinliğin maskotu: temada maskot görseli tanımlıysa o, değilse varsayılan (geçici) piksel dinozor.
 * Görsel adresi yalnızca https olabilir (şema + veritabanı kısıtı); piksel keskinliği korunur.
 */
export function EventMascot({ imageUrl, className, scale = 8 }: { imageUrl: string | null | undefined; className?: string; scale?: 4 | 6 | 8 }) {
  if (imageUrl) {
    return (
      // Yönetici tarafından girilen harici görsel: next/image optimizasyonu için izinli alan adı listesi gerekmez.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={imageUrl} alt="" className={cn("pixelated h-auto w-full object-contain object-bottom", className)} />
    );
  }
  return <Mascot scale={scale} className={cn("h-auto w-full", className)} />;
}
