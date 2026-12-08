/**
 * Henüz geliştirilmemiş modüllerin herkese açık sitedeki bağlantı noktaları.
 * Modül tamamlandığında burada açılır; kapalıyken arayüz çalışmayan bir işlem sunmaz.
 */
export const FEATURES = {
  /** Başvuru formu. Kapalıyken başvuru dönemi açık olsa bile "Başvuru Yap" butonu pasif ve açıklamalıdır. */
  applications: false,
} as const;
