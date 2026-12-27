# Dinamik yapılandırma kontrolü

Gereksinim (REQUIREMENTS §7): etkinliğe göre değişen değerler kaynak koda sabitlenmez; yönetim panelinden düzenlenir ve veritabanında etkinlik bazında saklanır. Bu tablo 22 Aralık 2026'da kod üzerinden tek tek kontrol edildi.

| Değer | Nereden düzenlenir | Nerede saklanır |
| --- | --- | --- |
| Etkinlik adı, yılı, adresi, açıklama | Etkinlik → Genel bilgiler | `events` |
| Başvuru, kamp, eğitim, yarışma, teslim, jüri, oylama, sonuç tarihleri | Etkinlik → Tarihler / Kamp takvimi | `events` (UTC) |
| Programcı/tasarımcı kontenjanları, iletişim | Etkinlik → Kontenjan ve iletişim | `event_settings` |
| Başvuru formu alanları, izinli e-posta alanları | Başvurular → Form ayarları | `application_form_fields`, `application_settings` |
| Başvuru değerlendirme kriterleri ve ağırlıkları | Başvurular → Değerlendirme | `application_criteria` |
| Öncelik kuralları (sınıf, önceki başvuru bonusu), davet yanıt süresi | Başvurular → Kabul kuralları | `application_settings` |
| Takım sayısı ve takım başına programcı/tasarımcı | Takımlar → Ayarlar | `event_settings` |
| Devam zorunluluğu (%), geç sayılma eşiği | Etkinlik → Kontenjan ve iletişim | `event_settings` |
| Yaratıcı girdi türleri ve sayıları | Takımlar → Yaratıcı girdiler | `creative_input_fields` |
| Eğitmen ücretleri (genel veya eğitime özel, geçmişi korunur) | Hakediş → Ücretler | `instructor_rates` |
| Yarışma teması, açıklanma anı, kurallar, süre | Yarışma | `competitions`, `events` |
| Jüri ölçütleri ve ağırlıkları | Jüri ve sonuçlar → Ölçütler | `evaluation_criteria` |
| Ödül kategorileri | Jüri ve sonuçlar → Ödüller | `awards` |
| Sertifika türleri, metinleri, imzacılar; devam koşulu | Sertifikalar → Şablonlar (eşik: devam zorunluluğu) | `certificate_templates`, `event_settings` |
| Görsel tema (renkler, yazı tipi, logo, kapak ve maskot yükleme) | Etkinlik → Görsel tema | `event_themes` |
| Ana sayfa bölümlerinin sırası ve görünürlüğü | Etkinlik → Görsel tema | `event_themes` |
| Medya kotası (MB) | Etkinlik → Kontenjan ve iletişim | `event_settings` |
| Görünürlük: ana sayfada gösterilen ekip, sponsorlar, medya, duyuru hedefi | Ekip / Sponsor ve bütçe / Medya / Duyurular | ilgili tablolar |
| E-posta metinleri | E-posta şablonları (sistem yöneticisi) | `email_templates` |
| Bütçe kategorileri ve planlanan tutarlar | Sponsor ve bütçe | `budget_categories` |

**Kopyalama:** yeni etkinlik önceki bir etkinlikten kopyalanabilir (ayarlar, tema, SSS). Kopya bağımsızdır; kaynağın veya geçmiş etkinliğin kayıtları değişmez (`tests/integration/events.test.ts`). Dondurulan değerler (onaylı hakediş ücreti, sonuç anındaki başvuru puanı, sertifika içeriği, jürinin değerlendirdiği oyun sürümü) sonradan ayar değişse de korunur.

## Sistem düzeyinde sabitler (etkinliğe göre değişmez, bilinçli olarak kodda)

| Sabit | Yer | Neden |
| --- | --- | --- |
| Dosya boyutu sınırları (transkript ve materyal 10 MB, görsel 5 MB / 40 MP, oyun ZIP) | `lib/storage.ts`, `modules/games/build.ts` | Güvenlik ve disk koruması |
| İzinli oyun dosya türleri, oynatma bağlantısı süresi | `modules/games/build.ts`, `play-token.ts` | Güvenlik |
| Hız sınırları (giriş, başvuru, kullanıcı başına dakikada 120 yazma işlemi) | `lib/auth.ts`, `lib/rate-limit.ts` | Kötüye kullanım koruması |
| Onay bekleyen medya sınırı (kişi başı 50) | `modules/media/service.ts` | Kötüye kullanım koruması |
| Saat dilimi (Europe/Istanbul) | `utils/datetime.ts` | Kurum yerel saati |

## Ortam değişkenleri

Yalnızca `src/lib/env.ts` üzerinden okunur ve ilk kullanımda doğrulanır. Üretimde (`APP_ENV=production`) şunlar zorunludur ve test edilir (`tests/integration/env.test.ts`): https `APP_URL`, ondan farklı https `GAMES_ORIGIN`, `SMTP_HOST`, örnek değer olmayan rastgele `BETTER_AUTH_SECRET`. `STORAGE_DRIVER=s3` seçilirse kova adı ve anahtarlar zorunludur. `DATA_RETENTION_MONTHS` isteğe bağlıdır; boşken otomatik silme kapalıdır, 6 aydan kısa süre kabul edilmez. `CLAMAV_HOST`/`CLAMAV_PORT` isteğe bağlıdır; tanımlanırsa transkript, materyal ve oyun ZIP'leri taranır. Demo verisi (`npm run db:seed`) üretimde yalnızca `ALLOW_DEMO_SEED=true` ve yönetici şifresinden farklı bir `SEED_DEMO_PASSWORD` ile çalışır (DEPLOYMENT.md).

Vercel için: `STORAGE_DRIVER=vercel-blob` (`BLOB_READ_WRITE_TOKEN` zorunlu), `CRON_SECRET` (en az 16 karakter) ve varsa migration için `DATABASE_URL_UNPOOLED`. Adımlar: `docs/DEPLOYMENT.md`.

Demo/ödev sunucusu için: `DEMO_LOGIN=true` giriş ekranında şifresiz demo rol girişini açar (varsayılan `false`).
