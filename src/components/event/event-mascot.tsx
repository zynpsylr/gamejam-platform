/** Etkinlik temasında tanımlı özel maskot görseli. Tanımlı değilse sahne varsayılan dinozoru (AnimatedDino) kullanır. */
export function EventMascot({ imageUrl }: { imageUrl: string }) {
  // Yönetici tarafından girilen harici görsel: next/image optimizasyonu için izinli alan adı listesi gerekmez.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={imageUrl} alt="" className="pixelated h-auto w-full object-contain object-bottom" />;
}
