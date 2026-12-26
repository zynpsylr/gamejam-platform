# Güvenlik raporu

Tarih: 22 Aralık 2026 · Kapsam: `claude/project-thread-suhpl1` dalındaki kod (Aşama 1–15). Tehdit modeli: [THREAT_MODEL.md](THREAT_MODEL.md).

Bu rapor bir kod incelemesi ve otomatik testlerin sonucudur; harici bir sızma testi **yapılmamıştır**. Canlı ortam henüz kurulmadığı için ağ, TLS ve sunucu sertleştirmesi bu raporun dışındadır.

## Yapılan kontroller

| Kontrol | Yöntem | Sonuç |
| --- | --- | --- |
| Her sunucu aksiyonu oturum/yetki doğruluyor mu | `src/modules/*/actions.ts` içindeki tüm dışa açık fonksiyonların taranması | Uygun. Oturum gerektirmeyen 5 aksiyon başvuru/kabul akışındadır; bunlar etkinliğe bağlı, imzalı ve süreli başvuru çerezini doğrular. |
| Her rota yetki doğruluyor mu | `src/app/**/route.ts` taraması | Uygun. Kimliksiz rotalar: oyun oynatma (HMAC imzalı, süreli adres), sponsor logosu ve herkese açık medya (yalnızca yayımlanmış içerik), auth uç noktası. |
| Yetkisiz kayıtta varlık sızıntısı | Entegrasyon testleri | Yetkisiz erişim her modülde "bulunamadı" döner. |
| SQL enjeksiyonu | `$queryRawUnsafe`/`$executeRawUnsafe` araması | Kullanım yok. Ham SQL yalnızca parametreli `$queryRaw` etiketli şablonlarla (satır kilitleri, dizi). |
| XSS | `dangerouslySetInnerHTML` araması | Tek kullanım: sunucunun `qrcode` kütüphanesiyle ürettiği yoklama QR SVG'si (kullanıcı girdisi değil). Diğer tüm çıktılar React ile kaçışlanır. |
| Açık yönlendirme | Giriş sonrası `next` parametresi | **Bulgu düzeltildi:** `/\evil.example` biçimi (tarayıcıların `//` olarak yorumladığı) kabul ediliyordu. `utils/safe-redirect.ts` ve birim testi eklendi. |
| Gizli bilgiler | `git ls-files`, `.gitignore` | Depoda yalnızca `.env.example` (yer tutucular). `.env`, `.env.test`, `storage/` izlenmiyor. |
| Üretimde zayıf yapılandırma | `lib/env.ts` doğrulaması | **Sertleştirildi:** üretimde örnek/zayıf `BETTER_AUTH_SECRET` reddedilir; https `APP_URL`, ayrı https `GAMES_ORIGIN`, `SMTP_HOST` zorunlu. Testli (`tests/integration/env.test.ts`). Seed üretimde çalışmaz. |
| Dosya yükleme | Kod incelemesi + testler | Görseller sharp ile yeniden kodlanır (WebP, meta veri silinir, 5 MB / 40 MP). Transkript: tür ve sihirli bayt kontrolü, özel depoda. Eğitim materyali: izinli uzantı, sihirli bayt, 10 MB, arşivde makro/çalıştırılabilir dosya adı kontrolü; yalnızca indirme olarak ve yetkiyle sunulur (23 Aralık). Oyun ZIP: yol geçişi, sembolik bağlantı, çalıştırılabilir dosya, boyut/oran sınırları. |
| Güvenlik başlıkları | `next.config.ts` | CSP, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, üretimde HSTS. Dosya yanıtlarında ayrıca `default-src 'none'; sandbox`. |
| Oturum | Better Auth yapılandırması | Kayıt kapalı, 7 gün oturum, https'te `__Secure-` çerez, giriş ve şifre sıfırlamada hız sınırı. |
| Eşzamanlılık | Entegrasyon testleri | Kontenjan, takım, stok tahsisi ve arşivleme satır kilidiyle; düzenlemeler iyimser sürümle. Eş zamanlı ekipman tahsisi testi var. |
| Bağımlılıklar | `npm audit --omit=dev` | Aşağıya bakın. |

## Bağımlılık denetimi

`npm audit` 4 yüksek önemli uyarı veriyor. Hepsi `prisma` CLI paketinin bağımlılık zincirinde:

- `effect` (≤3.22.0, ReDoS, `@prisma/config` içinde): yalnızca CLI'nin yapılandırma okumasında çalışır. Uygulama çalışırken kullanıcı girdisi bu koda ulaşmaz.
- `mysql2` (≤3.24.6, `NO_BACKSLASH_ESCAPES` kipinde SQL enjeksiyonu): proje PostgreSQL kullanır (`@prisma/adapter-pg`). mysql2 hiç yüklenip çalıştırılmaz.

Önerilen düzeltme `prisma@8.0.0-rc` (yayın adayı, kırıcı sürüm). Bu nedenle **uygulanmadı**. Prisma 8 kararlı sürümü çıktığında yükseltilmesi önerilir. Durum: kabul edilen risk, istismar yolu yok.

## Kabul edilen riskler

1. **CSP `script-src 'unsafe-inline'`.** Next.js satır içi betikleri için gerekli. Nonce tabanlı CSP her sayfanın istek anında üretilmesini gerektirir; bu da Cache Components ile önbelleğe alınan genel sayfalarla çelişir. Telafi edici önlemler:
   - React kaçışlaması.
   - `dangerouslySetInnerHTML` yalnızca sunucu üretimi QR için.
   - `object-src 'none'`, `base-uri 'self'` ve `form-action 'self'`.
   - Kullanıcı HTML'i (oyunlar) ayrı origin'de ve sandbox içinde.
2. **Prisma CLI bağımlılık uyarıları** (yukarıda).
3. **Organizatörün kendi etkinliğindeki geniş yetkisi.** Tasarım gereğidir; denetim kaydı tutulur.

## Canlıya almadan önce yapılması gerekenler (kurum tarafı)

- HTTPS sertifikası, ayrı oyun alan adı (`GAMES_ORIGIN`) ve ters vekil yapılandırması. Ayrıntı: [DEPLOYMENT.md](DEPLOYMENT.md).
- Güçlü, rastgele `BETTER_AUTH_SECRET`; demo hesaplarının üretime **taşınmaması**.
- SMTP hesabı (SPF/DKIM).
- Düzenli veritabanı ve dosya yedeği: [BACKUP.md](BACKUP.md).
- İsteğe bağlı: harici sızma testi.

## 26 Aralık 2026 eklemeleri

- Transkript, eğitim materyali ve oyun ZIP'leri `CLAMAV_HOST` tanımlıysa ClamAV ile taranır; tarama yapılamazsa dosya kabul edilmez. Gerçek bir clamd ile deneme yapılmadı.
- Kullanıcı açık oturumlarını görüp kapatabilir; başka kullanıcının oturumuna erişim testle engellenir.
- Denetim kaydı ekranı yalnızca sistem yöneticisine açıktır ve salt okunurdur.
- Jüri adları yalnızca izinle ve sonuçlar yayınlandıktan sonra görünür.
