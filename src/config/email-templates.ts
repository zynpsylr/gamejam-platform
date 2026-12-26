/**
 * Otomatik e-posta şablonları. Sistem yöneticisi konu ve metni /admin/email-templates sayfasından özelleştirebilir;
 * özelleştirme yoksa buradaki varsayılan kullanılır. Yer tutucular {{ad}} biçimindedir ve yalnızca listelenenler geçerlidir.
 */
export const EMAIL_TEMPLATES = {
  announcement: {
    label: "Duyuru",
    vars: ["etkinlik", "baslik", "metin", "baglanti"],
    subject: "{{etkinlik}} · {{baslik}}",
    body: "{{metin}}\n\nAyrıntılar: {{baglanti}}",
  },
  "teams-published": {
    label: "Takımlar yayınlandı",
    vars: ["etkinlik", "takim", "baglanti"],
    subject: "{{etkinlik}} · Takımın belli oldu",
    body: "Game Jam takımın: {{takim}}.\nTakım arkadaşlarını ve yaratıcı girdileri çalışma alanında görebilirsin.\n\n{{baglanti}}",
  },
  "theme-revealed": {
    label: "Yarışma teması açıklandı",
    vars: ["etkinlik", "tema", "baglanti"],
    subject: "{{etkinlik}} · Yarışma teması açıklandı",
    body: "Yarışma teması: {{tema}}\n\nTakım çalışma alanından ayrıntılara ulaşabilirsin: {{baglanti}}",
  },
  "admission-reminder": {
    label: "Katılım onayı hatırlatması",
    vars: ["etkinlik", "son_tarih", "baglanti"],
    subject: "{{etkinlik}} · Katılımını onaylamayı unutma",
    body: "Katılım davetin {{son_tarih}} tarihinde geçersiz olacak. O zamana kadar onaylamazsan yerin yedek adaya geçer.\n\nSana gelen kabul e-postasındaki kişisel bağlantıyı kullan ya da başvuru sayfasından yeni bağlantı iste: {{baglanti}}",
  },
  "application-reminder": {
    label: "Başvuru son günü hatırlatması",
    vars: ["etkinlik", "son_tarih", "baglanti"],
    subject: "{{etkinlik}} · Başvuruların kapanmasına 24 saatten az kaldı",
    body: "Başvurun bizde. Bilgilerini veya transkriptini güncellemek istersen son tarih: {{son_tarih}}.\n\nE-postandaki takip bağlantısını kullan ya da yenisini iste: {{baglanti}}",
  },
  "training-reminder": {
    label: "Eğitim hatırlatması",
    vars: ["etkinlik", "egitim", "baslangic", "konum", "baglanti"],
    subject: "{{etkinlik}} · Yaklaşan eğitim: {{egitim}}",
    body: "{{egitim}} eğitimi {{baslangic}} tarihinde başlıyor.\nKonum: {{konum}}\n\n{{baglanti}}",
  },
  "submission-reminder": {
    label: "Teslim hatırlatması",
    vars: ["etkinlik", "son_tarih", "baglanti"],
    subject: "{{etkinlik}} · Oyun teslimine 24 saatten az kaldı",
    body: "Oyun teslim son tarihi: {{son_tarih}}.\nNihai sürümü seçmeyi unutmayın; süre dolunca teslim kilitlenir.\n\n{{baglanti}}",
  },
  "jury-reminder": {
    label: "Jüri hatırlatması",
    vars: ["etkinlik", "bekleyen", "son_tarih", "baglanti"],
    subject: "{{etkinlik}} · Bekleyen değerlendirmeleriniz var",
    body: "Onaylanmamış {{bekleyen}} değerlendirmeniz var. Değerlendirme süresi {{son_tarih}} tarihinde bitiyor.\n\n{{baglanti}}",
  },
  "results-published": {
    label: "Sonuçlar açıklandı",
    vars: ["etkinlik", "baglanti"],
    subject: "{{etkinlik}} · Sonuçlar açıklandı",
    body: "Game Jam sonuçları ve ödüller yayınlandı.\n\n{{baglanti}}",
  },
} as const satisfies Record<string, { label: string; vars: readonly string[]; subject: string; body: string }>;

export type EmailTemplateKey = keyof typeof EMAIL_TEMPLATES;

export function renderTemplate(text: string, vars: Record<string, string>) {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (match, name: string) => (name in vars ? vars[name] : match));
}

export function unknownPlaceholders(key: EmailTemplateKey, text: string) {
  const allowed = new Set<string>(EMAIL_TEMPLATES[key].vars);
  return [...text.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]).filter((name) => !allowed.has(name));
}
