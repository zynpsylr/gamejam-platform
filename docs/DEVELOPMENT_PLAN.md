# Geliştirme Planı

Durum işaretleri: ✅ tamamlandı · 🔄 devam ediyor · ⏳ bekliyor (onay bekleniyor)

> Kural: Her aşama sonunda rapor verilir. 22 Aralık 2026'da proje sahibi kalan aşamaların sırayla, ara onay beklemeden geliştirilmesine ve PR açılmasına izin verdi; son kontrolü kendisi yapacak. Geri dönüşü zor mimari kararlar, veri kaybı riski veya eksik harici servis yine sorulur.

## Gereksinim durumu (22 Aralık 2026, gerçek kod ve testlerle kontrol edildi)

| Alan (proje sahibinin aşama listesi) | Durum | Nerede |
| --- | --- | --- |
| 1 Kullanıcı/yetki, etkinlik, tema, genel site | Tamamlandı ve doğrulandı (kamp takvimi tarihleri eklendi); logo/kapak dosya yükleme ve bölüm sıralama kısmen | `modules/users`, `modules/events`, `/admin/events`, `/events` |
| 1.1 Profil düzenleme, şifre değiştirme | Tamamlandı ve doğrulandı | `/profile`, `modules/users` |
| 2 Başvuru, doğrulama, takip, puanlama, asil/yedek, kabul | Tamamlandı ve doğrulandı (sıralama CSV dahil) | `modules/applications`, `modules/admissions` |
| 3 Rol bazlı panel, eğitim, materyal, yoklama, devam | Tamamlandı ve doğrulandı; jüri/takım kartları ilgili modüllerle gelecek | `modules/trainings`, `modules/attendance`, `/trainings`, `/admin/events/[id]/trainings`, `/attendance` |
| 4 Eğitmen hakedişleri | Tamamlandı ve doğrulandı | `modules/payments`, `/payments`, `/admin/events/[id]/payments` |
| 5 Yaratıcı girdiler ve takım oluşturma | Tamamlandı ve doğrulandı | `modules/creative`, `modules/teams`, `/team`, `/admin/events/[id]/teams` |
| 6 Yarışma, görev, Devlog, destek | Tamamlandı ve doğrulandı | `modules/competition`, `modules/workspace`, `/team/[id]`, `/support`, `/admin/events/[id]/competition` |
| 7 Oyun teslimi, galeri, HTML5 oynatma | Tamamlandı ve doğrulandı. Üretimde ayrı oyun alan adı (`GAMES_ORIGIN`) ve ters vekil yapılandırması gerekir (ARCHITECTURE.md) | `modules/games`, `/team/[id]/game`, `/admin/events/[id]/games`, `/games`, `/play/...` |
| 8 Jüri ve sonuçlar, halkın favorisi | Tamamlandı ve doğrulandı | `modules/jury`, `/jury`, `/admin/events/[id]/jury`, etkinlik "Sonuçlar ve ödüller", oyun sayfası oylama |
| 9 Duyuru ve bildirimler | Tamamlandı ve doğrulandı | `modules/announcements`, `/notifications`, `/admin/events/[id]/announcements`, `/admin/email-templates`, e-posta işçisi |
| 10 Medya ve galeri | Tamamlandı ve doğrulandı | `modules/media`, `/gallery`, `/gallery/[id]`, `/uploads`, `/events/[slug]/wall`, `/admin/events/[id]/media` |
| 11 Sertifika | Tamamlandı ve doğrulandı | `modules/certificates`, `/certificates` (Belgelerim), `/verify`, `/admin/events/[id]/certificates` |
| 12 Sponsor, bütçe, kaynak | Tamamlandı ve doğrulandı | `modules/sponsors`, `modules/resources`, `/admin/events/[id]/{sponsors,resources,tasks}`, `/admin/inventory`, etkinlik/ana sayfa sponsorları, takım sayfası çalışma alanı |
| 13 Arşiv | Tamamlandı ve doğrulandı | `modules/events/archive.ts`, yönetim "Arşivlemeye hazırlık", `/events?when=past`, arşiv sayfasında özet ve takımlar |
| 14 Yönetim dashboard ve raporlar | Tamamlandı ve doğrulandı | `modules/reports`, `/admin` süreç özeti, `/admin/events/[id]/reports` (grafik, CSV, PDF), `/admin/reports` (yıllık karşılaştırma, CSV) |
| 15 Dinamik yapılandırma | Tamamlandı ve doğrulandı | `docs/CONFIGURATION.md`, `lib/env.ts` |
| 16 Güvenlik | Tamamlandı (inceleme, açık yönlendirme düzeltmesi) | `docs/THREAT_MODEL.md`, `docs/SECURITY_REPORT.md` |
| 17 Kritik kabul testleri | 24/24 senaryo testli | `docs/TEST_REPORT.md`, `tests/integration/acceptance.test.ts` |
| 18 Arayüz kontrolü | Tamamlandı | Aşama 7 bölümü |
| 19 Demo verisi ve belgeler | Tamamlandı; canlıya alma yapılmadı | `prisma/seed.ts`, `docs/REQUIREMENTS_TRACE.md`, `docs/LIMITATIONS.md` |
| Harici servis bekleyen | SMTP, üretim veritabanı/disk, HTML5 oyunları için ayrı alan adı, HTTPS sunucu | — |

## Aşama 1 — Temel altyapı ✅ (onay bekliyor)

| # | İş | Durum |
|---|---|---|
| 1.1 | Next.js 16 + TypeScript + Tailwind 4 kurulumu, ESLint | ✅ |
| 1.2 | `CLAUDE.md`, `docs/` belgeleri | ✅ |
| 1.3 | Ortak UI bileşenleri (shadcn/ui kalıbı) | ✅ |
| 1.4 | PostgreSQL + Prisma 7, ilk migration, güvenli seed (3 sentetik etkinlik) | ✅ |
| 1.5 | Better Auth: giriş, çıkış, şifre unutma/sıfırlama, hesap aktivasyonu | ✅ |
| 1.6 | Yetkilendirme: global rol, etkinlik rolü, kaynak sahipliği | ✅ |
| 1.7 | Public / panel / yönetim layout'ları, açık-koyu tema | ✅ |
| 1.8 | Kullanıcı yönetimi: liste (arama, sayfalama), oluştur, düzenle, global rol, pasifleştir, aktivasyon e-postası | ✅ |
| 1.9 | Etkinlik yönetimi: liste, oluştur, düzenle (sekmeler), kopyala, yayın durumu, aşama geçişi, SSS, tema, ekip ataması | ✅ |
| 1.10 | Testler: birim (yaşam döngüsü, tarih), entegrasyon (yetki, servisler, gerçek DB), E2E (giriş, yetki) | ✅ |
| 1.11 | README, build/type-check/lint/test | ✅ |

Faz 1'de **bilinçli olarak yapılmayanlar:** herkese açık etkinlik detay sayfaları, başvuru, dosya yükleme (logo/kapak şimdilik https URL), kalıcı e-posta kuyruğu (outbox), profil sayfası, FileUpload bileşeni.

Faz 1 notları:
- Yetkisiz kayıt adresinde 404 ekranı gösterilir; sayfalar akış (streaming) ile gönderildiği için HTTP durum kodu 200 kalabilir (veri sızmaz, E2E ile doğrulandı).
- CSP şimdilik `'unsafe-inline'` içeriyor; nonce tabanlı CSP Aşama 7'de.

## Aşama 2 — Genel web sitesi ve başvurular ✅ (onay bekliyor)

Hazırlık: ✅ `docs/DESIGN_SYSTEM.md` (Retro Pixel Art + Modern Gaming UI, 2026 paleti, maskot kuralları, etkinlik teması genişleme planı).

### Aşama 2.1 — Ortak tasarım sistemi ve public layout ✅ (onay bekliyor)

| İş | Durum |
|---|---|
| Design token'ları (renk, radius, tipografi, spacing), koyu varsayılan + açık tema, tercih kalıcılığı | ✅ |
| Pixelify Sans + Instrument Sans, Türkçe glif kontrolü | ✅ |
| BrandLogo, geçici Mascot, Container, SectionHeader, Card, Button `pixel` varyantı | ✅ |
| Public header (aktif sayfa, oturuma göre menü), mobil menü | ✅ |
| Public footer (dinamik yıl, doğrulanmamış bilgi yok) | ✅ |
| E2E: menü, tema kalıcılığı, oturum durumu, mobil menü, footer | ✅ |

### Aşama 2.2 — Ana sayfa ✅ (onay bekliyor)

| İş | Durum |
|---|---|
| Migration `event_theme_homepage`: `EventTheme` + `secondaryColor`, `backgroundColor`, `surfaceColor`, `textColor`, `displayFont` (enum), `mascotImageUrl`; `EventMembership.isPublic`; renk/URL CHECK kısıtları | ✅ |
| Etkinlik teması → CSS değişkenleri (`EventThemeScope`, `modules/events/theme.ts`); yalnızca etkinlik kapsayıcısına uygulanır | ✅ |
| Öne çıkan etkinlik kuralı, geri sayım hedefi, başvuru butonu durumu, 5 adımlı süreç (`modules/events/public.ts`, birim testli) | ✅ |
| Ana sayfa: hero (etkinlik sahnesi), geri sayım, etkinlik hakkında, aşama haritası, ekip, yayındaki diğer etkinlikler, geçmiş etkinlikler, SSS (accordion), boş durum | ✅ |
| Yönetim: genişletilmiş tema formu (kontrast doğrulaması, font listesi, maskot adresi), ekip üyesi için "Ana sayfada göster" (denetim kaydıyla) | ✅ |
| Seed: tema renkleri, açıklama, SSS, izinli ekip üyeleri (sentetik) | ✅ |
| Testler: birim (kurallar, tema), entegrasyon (ana sayfa verisi, görünürlük), E2E (ana sayfa, mobil taşma) | ✅ |

Kurallar ve kararlar:
- **Öne çıkan etkinlik:** yalnızca yayındaki etkinlikler aday. (1) Başvurusu şu an açık olan (birden fazlaysa başvurusu en erken kapanan), (2) yoksa bitmemiş etkinliklerden başlangıcı en erken olan, (3) yoksa en son biten. Diğer yayındaki etkinlikler "Yayındaki diğer etkinlikler", arşivlenmiş ve bitmiş olanlar "Geçmiş etkinlikler" alanında (en fazla 6).
- **Geri sayım:** başvuru öncesi → açılış, başvuru → kapanış, aday değerlendirme/katılım onayı → kamp başlangıcı, eğitim/takım → etkinlik bitişi, yarışma → etkinlik bitişi. Game Jam'in ayrı tarihleri Aşama 4'te gelecek. Geçmiş hedefte sayaç gösterilmez.
- **Başvuru butonu:** başvuru modülü yok (`config/features.ts` → `applications: false`). Dönem açıkken buton pasif ve nedeni yazılı; çalışmayan bağlantı yok.
- **Ekip:** varsayılan gizli. Organizatör/yönetici kişinin onayı alındıktan sonra "Ana sayfada göster"i açar. Yalnızca organizatör, eğitmen, yardımcı eğitmen; pasif kullanıcı ve e-posta gösterilmez. Kişinin kendi onayını profilinden vermesi profil sayfasıyla (Aşama 3) eklenebilir.
- **Hazır olmayan modüller:** oyunlar (Aşama 4) ve sponsorlar (Aşama 6) için sahte kayıt yerine açıkça hazırlanıyor/duyurulacak bilgisi gösterilir (proje sahibinin görsel revizyon talebi). Yarışma teması ve sonuçlar ana sayfada gösterilmez.
- **Font:** Silkscreen `latin-ext` alt kümesine rağmen ğ ş ı İ içermediği için listeden çıkarıldı; izinli fontlar Pixelify Sans, Jersey 10, Tiny5 (tarayıcıda doğrulandı).
- `EventSection` (bölüm görünürlüğü/sırası) ve dosya yükleme bu aşamada yapılmadı; maskot/kapak şimdilik https adresi.

### Aşama 2.2 — Ana sayfa görsel revizyonu (8 Aralık 2026)

Proje sahibinin talebi: Codédex Holiday Hackathon öncelikli referans, güçlü piksel oyun sahnesi, animasyon ve mobil görsel kalite. Tasarımın proje sahibi tarafından görsel kabulü bekleniyor.

Son kapsam yönlendirmesi: masaüstü web sürümü yeterli; ek mobil geliştirme ve görsel çalışma iptal edildi. Halihazırda çalışan responsive davranış korunur.

- Tam genişlikte özgün gece kampüsü görseli; başlık, tarih, konum ve başvuru durumu canlı HTML olarak sahne üzerine yerleştirildi. Görsel `public/images/gamejam-campus-v2.webp`; mevcut etkinlik kapağı ve özel maskot desteği korundu.
- Yeni illüstrasyon dahili imagegen ile üretildi, 1536 × 1024 WebP (270986 bayt). Kaynaklar ve tam prompt: `HOMEPAGE_ARTWORK.md`.
- Hero kademeli giriş, ateş böcekleri, masaüstünde sınırlı parallax, tek seferlik scroll reveal, kart hover ve sayaç geçişleri. Reduced-motion desteği, mobilde parallax kapalı.
- Gerçek bölümlere bağlantı veren etkinlik navigasyonu; hakkında, kontenjanlar, beş duraklı süreç, izinli ekip, etkinlik kartları ve SSS kompozisyonları.
- Yeni modül, paket, model veya migration eklenmedi. Mevcut dalın bekleyen `event_theme_homepage` migration'ı geliştirme verileri silinmeden uygulandı. Seed geliştirme veritabanında yeniden çalıştırılmadı.
- Eksik `.env.test` yerelde oluşturuldu (Git dışında); geliştirme veritabanından ayrı, bu iş için oluşturulan `_test` veritabanı kullanılıyor. SMTP kapalı.
- Doğrulama: build, lint ve typecheck başarılı. Vitest: 8 dosya, 72 test başarılı. Playwright: 22 test başarılı; giriş/erişim, kullanıcı/etkinlik yönetimi, ana sayfa, mobil menü, tema tercihi, görsel yüklenmesi, beş aşama ve reduced-motion dahil.
- Tarayıcıda masaüstü ve 390 × 844 mobil görünüm incelendi; mobil sahne kadrajı düzeltildi. E2E çalıştırması masaüstü ve mobil ekran görüntülerini `test-results/` içine üretir.
- Teknik kapsam: başvuru formu hâlâ kapalı; oyun ve sponsor modülleri geliştirilmedi. Etkinlik listesi/detay rotaları ve resmi maskot varlığı sonraki işlerdir.

Push sırasında bulunan uzak `887e220` commit'i merge ile korundu. Yeni hero kompozisyonuyla uyumlu etkinlik kapakları, ekip kartları, diyalog tarzı SSS, footer sprite'ları, oyun/sponsor hazırlık alanları ve gerçek tarih aralığından hesaplanan dönem ilerlemesi birleştirildi. Son kapsam masaüstüdür. Birleşmiş sürümde build, lint, typecheck ve 72 birim/entegrasyon testi yeniden başarılı; mobil senaryolar kapsam dışında bırakılarak 20 masaüstü E2E senaryosu başarılı. Hero ve tüm sayfa ekran görüntüleri incelendi.

### Aşama 2.3 — Başvuru formu ve doğrulama (8 Aralık 2026)

Proje sahibi bu aşamayı açıkça başlattı. Başvuru altyapısının aşağıdaki ilk dilimi uygulandı; tam aday değerlendirme / kabul modülü henüz tamamlanmadı.

- Masaüstü hero üst menüyle birlikte ilk ekrana sığar (1366×768 tarayıcı kontrolü). Yeni özgün dört kareli beyaz dinozor sprite'ı göz kırpar; reduced-motion ile durur. Kalın piksel imleç ve yan yana etkinlik kutuları eklendi. Özel etkinlik kapağı ve maskotu önceliklidir.
- `/events/[slug]/apply`: zorunlu kişisel/öğrencilik alanları, kategori, PDF transkript (10 MiB sınırı); isteğe bağlı GitHub, portfolyo, önceki deneyim, araçlar ve motivasyon. Ek alanlar ve zorunlulukları etkinlik bazında yönetilir.
- (Aşama 8b'de kaldırıldı) Üniversite e-postasına tek kullanımlık 30 dakikalık bağlantı; GET bağlantıyı tüketmez, açık doğrulama işlemi gerekir. Ayrı hashlenmiş 24 saatlik HttpOnly oturum; etkinlik bazlı erişim ve çıkışta iptal. E-posta bağlantısı istekleri DB üzerinden sınırlandırılır.
- Gerçek PostgreSQL kaydı: etkinlik/e-posta ve etkinlik/öğrenci numarası benzersizliği, sürüm kontrolü, transaction ve etkinlik satır kilidi. Süre içinde güncelleme; kapanıştan sonra salt okunur takip. Pasifleştirilen alanların yanıtları ve eski transkript sürümleri korunur.
- Transkriptler public dışında özel diskte. MIME/uzantı, PDF başlığı, boyut ve bilinen etkin eylem kontrolleri; yalnızca yetkili organizatöre indirme ve denetim kaydı. Bu kontroller antivirüs taraması değildir.
- `/admin/events/[id]/applications`: başvuru listesi/detayı, form ayarları, öğrencilik kontrolü. Ortak akademik listeyi yalnızca sistem yöneticisi yönetir. Öğrencilik doğrulaması manuel; OBS bağlantısı yoktur.
- Temel bireysel başvuru sonucu yayınlama: aday değerlendirme / katılım onayı aşamasında, kabul için doğrulanmış öğrencilik ve kategori kontenjanı zorunlu. Ağırlıklı sıralama, otomatik asil/yedek, davet ve katılım onayı kapsam dışıdır.
- `EmailOutbox` ve `npm run mail:worker`: transaction içinde kalıcı bildirim kuyruğu, eşzamanlı işçi kilidi, tekrar deneme. SMTP yoksa `DEVELOPMENT_LOGGED`, gönderilmiş sayılmaz. Gerçek SMTP teslimatı bu ortamda sınanmadı.
- `application_foundation` migration'ı geliştirme ve ayrı test veritabanına uygulandı; eski kayıtlar silinmedi. `db:catalog` yalnızca eksik başlangıç kayıtlarını ekler, mevcut ayarları değiştirmez. 28 akademik birim, mühendislik ve güzel sanatlar için 13 başlangıç bölümü; tüm bölümlerin eksiksiz OBS kataloğu değildir. Listede olmayan bölüm yazılabilir ve manuel kontrol edilir.
- Doğrulama: production build, type-check, lint başarılı. 89 birim/entegrasyon testi ve 22 masaüstü E2E testi başarılı. E2E: gerçek doğrulama/başvuru/güncelleme, tekrar kullanılan bağlantının reddi, yetkisiz dosya erişimi, yetkili indirme ve öğrencilik kontrolü dahil. Ek mobil çalışma yapılmadı.

Bu kayıt, üstteki 2.2 tarihçesinde yer alan “başvuru kapalı / form yok” durumunu günceller.

### Aşama 2.4 — Etkinlik listesi/detay, aday değerlendirme ve kabul (15 Aralık 2026)

Proje sahibinin "projeyi bitir" talebiyle Aşama 2'nin kalan işleri tamamlandı. Sonraki aşamalara (3–7) proje sahibinin onayıyla geçilecek.

- **Etkinlikler ve arşiv** (`/events`): yayındaki ve arşivlenmiş etkinlik kartları; arama (ad, özet, konum), yıl ve aktif/geçmiş filtresi sunucuda; sayfalama. Taslaklar listelenmez. Menü ve footer'daki "Etkinlikler" bağlantısı açıldı, etkinlik kartları detaya bağlanır.
- **Etkinlik detay** (`/events/[slug]`): ana sayfanın tanıtım bölümleri ortak `EventOverview` bileşenine taşındı; detay sayfası etkinliğin kendi temasıyla hero, geri sayım, hakkında, aşama haritası, izinli ekip, SSS ve iletişim bilgisini gösterir. Arşivlenmiş etkinlik notu; taslak/olmayan etkinlikte 404.
- **Migration `admissions`**: `ApplicationCriterion` (ağırlık 1–100, en yüksek puan), `ApplicationReview` (unique(applicationId, reviewerId), özel not), `ApplicationReviewScore`, `Admission` (INVITED / CONFIRMED / DECLINED / EXPIRED, yanıt son tarihi). `ApplicationSettings`: öncelikli sınıflar, sınıf ve "önceki etkinlikte kabul edilmedi" öncelik puanları, davet yanıt süresi. `Application`: gerekçeli manuel karar, dondurulmuş sıra ve puan. CHECK kısıtları eklendi; mevcut veriler korunur.
- **Aday değerlendirme** (`/admin/events/[id]/applications/ranking` ve başvuru detayı): kriter yönetimi, her organizatörün bağımsız puanı ve özel notu, GitHub herkese açık profil özeti (API erişilemezse bilgi notu; değerlendirme etkilenmez), gerekçeli manuel karar (denetim kaydıyla).
- **Ağırlıklı sıralama** (`modules/admissions/ranking.ts`, birim testli): kriter ortalamaları ağırlıklarla 0–100'e çevrilir, öncelik puanları eklenir; eşitlikte GNO, sonra başvuru zamanı. Manuel kabul önce koltuk alır; kalan kontenjan sıraya göre asil, sonrası yedek; öğrenciliği doğrulanamayan ret.
- **Toplu sonuç yayını**: etkinlik satırı kilitli tek transaction; öğrencilik kontrolü bekleyen veya değerlendirilmemiş başvuru varken yayınlanmaz. Asillere süreli katılım daveti, herkese kalıcı kuyrukla bildirim. Yayından sonra puan ve kriterler kilitlenir.
- **Katılım onayı**: aday doğrulanmış başvuru oturumuyla onaylar/reddeder. Onayda hesabı varsa yeniden kullanılır, yoksa oluşturulur, `PARTICIPANT` olarak eklenir ve 72 saatlik tek kullanımlık aktivasyon bağlantısı kuyruğa alınır. Süresi dolan davet geçersizdir; `mail:worker` dakikada bir süresi dolan davetleri kapatır ve bildirir (sayfa ziyaretine bağlı değil).
- **Yedekten davet**: boş koltuk (kontenjan − onaylı/süresi dolmamış davet) varsa dondurulmuş sıradaki yedek davet edilir; eşzamanlı davetler kontenjanı aşamaz.
- **Aşama kuralı**: sonucu açıklanmamış başvuru varken katılım onayı aşamasına geçilemez.
- Tekil sonuç yayını korunur; kabulde artık davet oluşturur ve kontenjanı tutulan koltuklara göre kontrol eder.
- **Hata düzeltmeleri**: akışla (streaming) gönderilen sayfalarda React yer değiştirmeden önce kısa süre iki kopya bulunduğu için ara sıra düşen E2E testleri (hero ve başvuru) görünür öğeye göre sağlamlaştırıldı.
- Doğrulama: typecheck, lint, production build başarılı. Vitest: 12 dosya, 111 test (22 yeni). Playwright: 27 test arka arkaya üç kez başarılı (yeni: etkinlik listesi/detay, uçtan uca puanlama → yayın → aday onayı → katılımcı hesabı).
- Kapsam dışı (sonraki işler): `EventSection`, logo/kapak/maskot dosya yükleme ve S3 adaptörü, gerçek SMTP teslimat testi, katılımcı profil sayfası (Aşama 3).

### Sonraki

- `EventSection` (bölüm görünürlüğü/sırası), logo/kapak/maskot yükleme → **dosya depolama altyapısı** (local + S3 adaptörü, `StoredFile` tablosu)
- Gerçek SMTP yapılandırması ve teslimat testi; işçi süreç yönetimi, özel dosya diskinin yedeklemesi ve saklama politikası
- Akademik bölüm kataloğunun yöneticiyle tamamlanması; S3 ihtiyacı oluşursa adaptör (bu dilimde yerel kalıcı disk)

## Aşama 3 — Eğitim kampı ve eğitmen hakedişleri ✅ (22 Aralık 2026)

Proje sahibinin aşama listesindeki 3 (panel ve eğitim kampı) ve 4 (hakediş) birlikte tamamlandı.

- **Migration `training_camp`**: `User` profil alanları (telefon, GitHub, portfolyo, tanıtım); `EventSettings.minAttendanceRate` (%70) ve `lateThresholdMinutes` (15 dk); `Training` (sürüm alanı, SCHEDULED/COMPLETED/CANCELLED), `TrainingInstructor` (eğitmen/yardımcı), `TrainingMaterial` (https bağlantı, gizlenebilir), `TrainingQuestion`/`TrainingAnswer`, `TrainingFeedback` (1–5, kişi başı tek); `AttendanceSession` (QR anahtarının yalnızca SHA-256 özeti ve son geçerlilik), `Attendance` (unique(sessionId, userId)), `AttendanceHistory`; `InstructorRate` (değişmez satırlar, eğitime özel veya genel), `TrainingDurationApproval`, `InstructorPayment` (Decimal(12,2), onay anındaki saatlik ücret ve tutar dondurulur). CHECK kısıtları eklendi.
- **Migration `payment_corrections`**: bir süre onayına en fazla bir geçerli hakediş (iptal edilmemiş satırlar için kısmi unique index). Düzeltme: hakediş gerekçeyle iptal edilir, süre bildirimi yeniden açılır, yeniden onay yeni kayıt oluşturur; iptal edilen satır geçmişte kalır.
- **Eğitim yönetimi** (`/admin/events/[id]/trainings`): takvim (gün gün) ve liste, oluşturma/düzenleme (eş zamanlı düzenlemede sürüm kontrolü), birden çok eğitmen/yardımcı eğitmen (yalnızca etkinlik ekibinden), etkinlik tarihleri dışında eğitim reddedilir, gerekçeli iptal. Yayındaki etkinlikte yeni eğitim, tarih/yer değişikliği ve iptal katılımcılara ve eğitmenlere kalıcı kuyrukla e-postalanır.
- **Eğitim sayfası** (`/trainings/[id]`): bilgiler, materyaller (eğitmen ekler/gizler), soru-cevap (katılımcı sorar, eğitmen yanıtlar/gizler), katılımcı değerlendirmesi (eğitim başladıktan sonra), eğitmene isimsiz değerlendirme listesi ve ortalama, katılımcının kendi yoklaması, eğitmenin süre bildirimi. Erişim: organizatör/yönetici, etkinlik eğitmenleri ve katılımcıları; taslak etkinlikte yalnızca organizatör; diğer herkese 404.
- **Yoklama** (`/trainings/[id]/attendance`): oturum ekleme, süreli QR (1–120 dk; yeni QR eskisini geçersiz kılar; kod yalnızca üretildiği anda gösterilir), katılımcı `/attend?t=…` bağlantısında giriş yapıp butonla onaylar. Geç kalma eşiği etkinlik ayarından. Süresi dolmuş/kapatılmış kod, katılımcı olmayan kullanıcı ve mükerrer yoklama reddedilir. Elle işaretleme; mevcut kaydın düzeltilmesi gerekçe ister. Her değişiklik `AttendanceHistory` ve denetim kaydına yazılır.
- **Devam** (`/admin/events/[id]/attendance`): oran = (katıldı + geç) / (gerçekleşen oturum − mazeretli); kaydı olmayan gerçekleşmiş oturum devamsızlıktır. Koşulu sağlamayanlar filtresi, CSV, uyarı e-postası (kişi başı günde bir). Katılımcı kendi oranını panelde görür; altındaysa uyarı gösterilir.
- **Hakediş** (`/admin/events/[id]/payments`, `/payments`): kişi ve eğitim bazlı ücret tarifeleri; eğitmen süreyi eğitim tamamlandıktan sonra bildirir; organizatör onaylar/reddeder; onayda geçerli tarife (eğitime özel önce, onay anından sonra eklenen tarifeler hariç) ile tutar Decimal olarak hesaplanıp dondurulur; tarife yoksa onay engellenir. Ödendi/iptal; kişi bazlı toplam süre ve hakediş, etkinlik toplam eğitim maliyeti; CSV. Eğitmen yalnızca kendi kayıtlarını görür.
- **Panel**: rol bazlı menü (Eğitimlerim, Hakedişlerim, Profilim), dashboard'da yaklaşan eğitimler, devam durumu ve devamsızlık uyarısı. **Profil**: ad, telefon, GitHub, portfolyo, görsel adresi, tanıtım; Better Auth ile şifre değiştirme (diğer oturumlar kapatılır).
- **Diğer**: aday sıralaması için CSV dışa aktarma (Aşama 2.6 eksiği); CSV'lerde Excel için BOM ve formül enjeksiyonu kaçışı; ana sayfa hero'suna az sayıda piksel kar tanesi ("hareketi azalt" açıkken gizli); `dev`, `build`, `typecheck` öncesi `prisma generate` (yerelde eski Prisma client'tan kaynaklanan `studentReviewNote` tip hatasını önler); seed eğitim/yoklama/hakediş örnekleri ve 5 yeni sentetik hesap ekler (tekrar çalıştırılabilir).
- **Doğrulama**: typecheck, lint, production build başarılı. Vitest 15 dosya, 128+ test (yoklama kuralları, hakediş hesabı, CSV birim testleri; süresi dolmuş QR, mükerrer yoklama, yetki, onaydan sonra tarife değişikliği, başkasının hakedişi, eş zamanlı onay, düzeltme entegrasyon testleri). Playwright 29 test (yeni: QR yoklama uçtan uca, hakediş onayı).
- **Kapsam dışı / sonra**: materyal için dosya yükleme (şimdilik https bağlantı; dosya depolama altyapısıyla gelecek), uygulama içi bildirim (Aşama 9), eğitmen dashboard'unda destek talepleri (Aşama 6).

## Aşama 4a — Yaratıcı girdiler ve takım oluşturma ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 5.

- **Migration `teams`**: etkinlik takvimi alanları (eğitim başlangıç/bitiş, yaratıcı girdi son tarihi, yarışma başlangıç/bitiş, teslim son tarihi, jüri başlangıç/bitiş, sonuç açıklama) ve `teamsPublishedAt`; `EventSettings` takım kuralları (takım sayısı, takım başına programcı/tasarımcı); `EventMembership.category`; `CreativeInputField` (TEXT/COLOR/SENTENCE, zorunlu, aktif, sıra), `CreativeInput` (unique(fieldId, userId)); `TeamGeneration` (PREVIEW/FINALIZED/DISCARDED, tohum, kurallar ve atama JSON olarak dondurulur), `Team`, `TeamMember` (silinmez; `leftAt` + gerekçe; bir etkinlikte tek aktif takım için kısmi unique index). **Migration `participant_category_backfill`**: onaylı katılımcıların kategorisi kabul edilen başvurudan doldurulur.
- **Kamp takvimi** (etkinlik yönetimi → "Kamp takvimi" sekmesi): isteğe bağlı kilometre taşları ve sıralama kuralları (ör. jüri teslimden sonra, sonuç jüriden sonra).
- **Yaratıcı girdiler**: varsayılan alanlar tek tıkla (2 kavram, 2 renk, 1 cümle); alan ekleme/düzenleme/pasifleştirme; girdi toplanmış alanın türü değiştirilemez. Katılımcı renk seçiciyle girer; son tarihe (yoksa takımlar yayınlanana) kadar düzenler. Eksik girdi takibi. Takımlar yayınlanmadan kimse başkasının girdisini göremez; sonra yalnızca aktif takım arkadaşlarınınkini görür.
- **Takım oluşturma** (`modules/teams/generate.ts`, birim testli): tohumlu karıştırma ile her takıma tam kural kadar programcı/tasarımcı; yetersiz adayda takım oluşmaz (açıklamalı hata); fazla adaylar "atanmadı" listesinde. Ön izleme saklanır; yeniden oluşturma eski ön izlemeyi geçersiz kılar; kesinleştirme yalnızca son ön izlemeyle ve aday listesi değişmediyse yapılır; yayın katılımcılara e-posta gönderir.
- **Manuel değişiklik**: gerekçeyle taşıma/ekleme/çıkarma; eski üyelik kapanır, çıkarılan kişinin takım sayfası erişimi anında biter; kurala uymayan takım uyarıyla gösterilir; hepsi denetim kaydında.
- **Takım çalışma alanı** (`/team`, `/team/[id]`): üyeler, kategoriler, profil bağlantıları, takım içi yaratıcı girdiler; takım adı, logo, tanıtım ve GitHub deposu (sürüm kontrollü). Erişim: aktif üye, organizatör, etkinlik eğitmenleri (salt okuma).
- Etkinlik kopyalanınca takım kuralları ve girdi alanları gelir; takımlar ve girdiler gelmez. Seed iki yayınlanmış takım ve örnek girdiler ekler.
- **Doğrulama**: Vitest 18 dosya, 140 test; Playwright 30 test (yeni: takım görünürlüğü, gerekçeli çıkarma, ayrılan üyeye 404).

## Aşama 4b — Game Jam yarışma süreci ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 6.

- **Migration `competition_workspace`**: `Competition` (tema, açıklama, açıklanma zamanı, kurallar, bildirim damgası, sürüm), `TeamTask` (TODO/IN_PROGRESS/DONE, sorumlu, son tarih, sürüm), `Devlog` (https görsel, gizlenebilir), `SupportRequest` (OPEN/ANSWERED/CLOSED, isteğe bağlı eğitmen), `SupportReply`.
- **Tema gizliliği**: tema yalnızca açıklanma anı (yoksa yarışma başlangıcı) geldiğinde sorgu sonucuna eklenir; öncesinde katılımcı çalışma alanı, dashboard ve genel etkinlik sayfası yanıtlarında/sayfa kaynağında yer almaz (entegrasyon ve E2E testli). Organizatör her zaman görür.
- **Otomatik açıklama**: `mail:worker` dakikada bir `notifyRevealedThemes` çalıştırır; `revealNotifiedAt` koşullu güncellendiği için tekrar/eş zamanlı çalışmada tek bildirim gider. Tema değişirse yeniden bildirilir.
- **Yarışma yönetimi** (`/admin/events/[id]/competition`): tema, açıklama, açıklanma zamanı, kurallar (sürüm kontrollü); gerekçeli süre uzatma (yalnızca ileri, jüri başlangıcını aşamaz, katılımcılara e-posta); değişiklik geçmişi; takım bazlı ilerleme (görev, Devlog, açık destek, GitHub).
- **Takım çalışma alanı** (`/team/[id]`): yarışma kutusu (tema, teslim tarihi, geri sayım, kurallar), görevler (sorumlu yalnızca aktif üye; eş zamanlı düzenleme koruması), Devlog (organizatör gizleyebilir), destek talepleri (eğitmene e-posta; atanmış eğitmen veya atanmamışsa tüm etkinlik eğitmenleri görür; eğitmen yanıtı "yanıtlandı", takımın yeni mesajı "açık"; takım/organizatör kapatır). GitHub deposu bağlantı olarak tutulur; GitHub erişilemezse çalışma alanı etkilenmez.
- **Eğitmen**: `/support` kuyruğu; dashboard'da açık talep, onaylı eğitim saati ve bekleyen hakediş özeti. **Katılımcı dashboard**: takım, tema (açıklandıysa) ve teslim tarihi.
- **Etkinlik detayı**: "Program" bölümü (eğitimler, Game Jam tarihleri, açıklandıysa tema, kurallar, yayınlanmış takımlar). Veri yoksa bölüm çizilmez.
- **Doğrulama**: Vitest 19 dosya, 144 test; Playwright 32 test (yeni: tema gizliliği + görev/Devlog/destek + eğitmen yanıtı; süre uzatma geçmişi).

## Aşama 4c — Oyun teslimi ve oyun galerisi ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 7.

- **Migration `game_submissions`**: `Game` (takım başına tek; bilgiler, kapak, nihai sürüm, teslim, yayın durumu PENDING/APPROVED/REJECTED/HIDDEN, sürüm), `GameVersion` (değişmez; giriş dosyası, dosya sayısı, boyut, SHA-256), `GameScreenshot` (kaldırma = `removedAt`). https bağlantı ve "teslim edilmiş oyunun nihai sürümü vardır" CHECK kısıtları.
- **Teslim penceresi**: yarışma başlangıcı → teslim son tarihi (yoksa yarışma bitişi). Takım yazma işlemleri etkinlik satırı kilitliyken denetlenir; süre dolunca bilgi, görsel, sürüm ve nihai seçim kapanır. Organizatör jüri başlayana kadar gerekçeyle nihai sürümü değiştirebilir (denetim kaydı from/to); jüri başladıktan sonra kimse değiştiremez.
- **Derleme doğrulama** (`modules/games/build.ts`): yalnızca ZIP; 80 MB arşiv, 250 MB açılmış, 3000 dosya, tek dosya 120 MB (zip bombası için bildirilen ve gerçek boyut). Yol aşımı, mutlak yol, gizli dosya, ters bölü, büyük/küçük harf çakışması reddedilir. Uzantı izin listesi (web dosyaları); PE/ELF/Mach-O imzalı içerik uzantıdan bağımsız reddedilir. Giriş: kökte veya tek klasörde `index.html`. Masaüstü sürümler yalnızca harici indirme bağlantısıdır.
- **İzole oynatma**: dosyalar `/play/<sürüm>/<imza>/<yol>` rotasından sunulur; imza HMAC ve süreli (önizleme 2 saat, genel 6 saat), yetki kontrolü imzayı üreten sayfada yapılır, oyun origin'i çerez okumaz. Yanıt CSP'si `sandbox` + `frame-ancestors APP_URL` içerir (dosya doğrudan açılsa da opak origin). Çerçeve: `allow-scripts allow-pointer-lock` (ayrı origin varsa `allow-same-origin` eklenir); top-navigation/popup/form/modal izni yok. Global güvenlik başlıkları `/play` hariç uygulanır.
- **Görseller**: kapak + en fazla 6 ekran görüntüsü; sharp ile WebP'ye yeniden kodlanır (meta veri atılır, 40 MP sınırı). `/media/games/...` rotası yayınlanmamış oyun görsellerini yalnızca takım erişimi olanlara verir.
- **Yayın onayı** (`/admin/events/[id]/games`): teslim özeti, sürümleri deneme, yayınla/reddet (gerekçe zorunlu)/gizle/yeniden yayınla; karar takıma e-postayla bildirilir. Nihai sürüm değişirse yayın onayı sıfırlanır.
- **Genel site**: `/games` (arama, etkinlik ve motor filtresi), `/games/[id]` (oynatma, ekran görüntüleri, çerezsiz YouTube/Vimeo, ekip, GitHub, harici indirme), ana sayfa vitrini ve etkinlik detayında "Oyunlar". Menüde "Oyunlar" etkin.
- **Seed**: arşivlenmiş 2025 kampına "Kum Saati" takımı ve yayınlanmış, oynanabilir sentetik demo oyunu (`prisma/demo-game`).
- **Doğrulama**: Vitest 21 dosya, 155 test (yeni: derleme doğrulama, pencere/yayın kuralları, teslim servisi ve görsel erişimi); Playwright 34 test (yeni: yalıtılmış çerçeve + başlıklar + imza kurcalama; yükleme → nihai teslim → süre kilidi → yayın).
- **Bilinen sınır**: imzalı oynatma adresi süresi dolana kadar (en çok 6 saat) gizlenen oyun için de çalışır. Oyun dosyaları uygulama sunucusunun diskinde tutulur; çok sunuculu kurulumda ortak disk gerekir.

## Aşama 5 — Değerlendirme ve sonuç ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 8.

- **Migration `jury_results`**: `EvaluationCriterion` (en yüksek puan, ağırlık, sıra, etkin), `JuryAssignment`, `Evaluation` (DRAFT/SUBMITTED, değerlendirildiği oyun sürümüne bağlı), `EvaluationScore`, `Award`, `PublicVote` (etkinlik × kullanıcı tekil); etkinliğe `publicVoteStartsAt/EndsAt` ve `resultsPublishedAt`. CHECK: puan aralıkları, onay ↔ onay zamanı; etkin ödül adı etkinlikte tekil.
- **Ölçütler**: organizatör ekler/düzenler, önerilen 5 ölçüt tek tıkla. İlk onaylı değerlendirmeden sonra ölçek, ağırlık, etkinlik durumu değişmez ve yeni ölçüt eklenmez.
- **Atamalar**: tek tek veya "tüm jüriyi tüm oyunlara ata". Takımda bulunmuş jüri üyesi o oyuna atanamaz (çıkar çatışması). Onaylı değerlendirmesi olan atama kaldırılamaz. Jüriye e-posta.
- **Değerlendirme** (`/jury`, `/jury/[id]`): jüri yalnızca kendi atamalarını görür; oyun nihai sürümle sandbox'lı çerçevede oynanır. Taslak kaydı (eksik puan olabilir), onay (tüm ölçütler zorunlu, aralık kontrolü) sonrası kilit; yalnızca jüri penceresinde. Diğer jürilerin puanları görünmez. Organizatör onaylı değerlendirmeyi gerekçeyle taslağa açabilir (denetim kaydı, jüriye e-posta).
- **Sıralama**: Σ(puan ÷ en yüksek × ağırlık) ÷ Σ ağırlık × 100, oyun puanı onaylı değerlendirmelerin ortalaması; eşit puana aynı sıra. Yalnızca organizatör görür.
- **Ödüller ve yayın**: ödüller teslim edilmiş oyunlara verilir. Sonuç yayını tüm etkin atamalar onaylanınca yapılır; takımlara e-posta. Yayından sonra ölçüt/atama/ödül değişmez; gerekçeyle geri alınabilir.
- **Halk oylaması**: oylama penceresinde, giriş yapmış ve e-postası doğrulanmış kullanıcı etkinlik başına tek oy verir (değiştirebilir); takım üyesi kendi oyununa oy veremez. Oy sayıları sonuç yayınına kadar gizli. Halkın favorisi sonuçlarda gösterilir.
- **Genel site**: etkinlik sayfasında "Sonuçlar ve ödüller", oyun sayfasında ödül rozetleri ve oylama paneli. Seed: arşivlenmiş kampta yayınlanmış sonuç, ödül ve 2 halk oyu.
- **Doğrulama**: Vitest 23 dosya, 163 test; Playwright 36 test.

## Aşama 6a — Duyurular ve bildirimler ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 9.

- **Migration `announcements_notifications`**: `Announcement` (hedef kitle PUBLIC/EVENT_MEMBERS/PARTICIPANTS/STAFF/JURY, DRAFT/SCHEDULED/PUBLISHED/ARCHIVED, zamanlama, e-posta, sabitleme, sürüm), `Notification` (kullanıcı, tekil dedupeKey, bağlantı, okunma), `EmailTemplate` (özelleştirme).
- **Duyurular** (`/admin/events/[id]/announcements`): taslak, ileri tarihe zamanlama, şimdi yayınla, arşivle. Yayında hedef kitledeki her etkin üyeye uygulama içi bildirim, işaretlenmişse şablonlu e-posta. Herkese açık duyurular etkinlik sayfasında "Duyurular" bölümünde.
- **Uygulama içi bildirimler** (`/notifications`): kayıtlı kullanıcıya giden tüm otomatik e-postalar (takım, tema, teslim, yayın kararı, jüri, sonuç, destek…) aynı dedupeKey ile bildirim olarak da yazılır; bağlantı yalnızca uygulama içi göreli yola çevrilir. Tek kullanımlık bağlantı içeren e-postalar (`inApp: false`) bildirime düşmez. Menüde okunmamış sayısı, tekil ve toplu okundu işaretleme.
- **Zamanlanmış işler** (`npm run mail:worker`, dakikada bir): zamanı gelen duyurular (koşullu güncelleme, tek teslim), teslim son tarihine 24 saatten az kala teslim etmemiş takımlara ve jüri bitişine 24 saatten az kala bekleyen değerlendirmesi olan jüriye hatırlatma (dedupe ile bir kez).
- **E-posta şablonları** (`/admin/email-templates`, sistem yöneticisi): duyuru, takımlar yayınlandı, tema açıklandı, teslim ve jüri hatırlatması, sonuçlar. Yalnızca tanımlı yer tutucular kabul edilir; varsayılana döndürme denetim kaydıyla.
- **Doğrulama**: Vitest 24 dosya, 167 test; Playwright 37 test.

## Aşama 6b — Medya ve galeri ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 10.

- **Migration `media_gallery`**: `MediaAlbum` (görünürlük, arşiv), `MediaItem` (fotoğraf veya YouTube/Vimeo, görünürlük PUBLIC/MEMBERS, durum PENDING/APPROVED/HIDDEN, duvar izni), `MediaTag`, `MediaLike`, `MediaComment` (gizlenebilir), `MediaReport` (OPEN/RESOLVED/DISMISSED). CHECK: tek kaynak (dosya xor video), https video; kullanıcı başına tek açık bildirim (kısmi unique).
- **Yükleme** (`/uploads`): etkinlik üyeleri fotoğraf (sharp ile WebP, meta veri ve konum silinir, 5 MB / 40 MP) veya video bağlantısı paylaşır; organizatör içeriği onaylı, diğerleri onay kuyruğuna düşer (kullanıcı başına 50 bekleyen sınırı). Arşivlenmiş etkinliğe yükleme yok.
- **Görünürlük**: onaylı + herkese açık (albümü de herkese açık) içerik genel galeride; üyelere özel içerik yalnızca etkinlik üyelerine; bekleyen içerik yalnızca yükleyene ve organizatöre. Dosya rotası `/media/items/[id]` aynı kuralları uygular.
- **Etkileşim** (`/gallery/[id]`): beğeni (aç/kapat), yorum (yükleyene bildirim), etiketleme (yükleyen/organizatör, yalnızca etkinlik üyeleri; etiketlenen kişi bildirim alır ve etiketi kaldırabilir), içerik ve yorum bildirimi.
- **Moderasyon** (`/admin/events/[id]/media`): onay/gizle, duvarda göster/kaldır, albümler, bildirimleri çözme (içerik/yorum gizlenir, aynı içerikteki diğer açık bildirimler kapanır) veya reddetme; denetim kaydı.
- **Genel site**: `/gallery` (etkinlik ve albüm filtresi), etkinlik sayfasında galeri önizlemesi, `/events/[slug]/wall` büyük ekran paylaşım duvarı (20 saniyede bir yenilenir, sekme gizliyken durur). Menüde "Galeri" etkin.
- **Seed**: Kış Game Jam'e sentetik piksel desenli 3 onaylı ve 1 onay bekleyen fotoğraf, bir albüm.
- **Doğrulama**: Vitest 25 dosya, 169 test; Playwright 38 test.

## Aşama 6c — Sertifikalar ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 11.

- **Migration `certificates`**: `CertificateTemplate` (tür: katılım, eğitim devamı, ödül, eğitmenlik, jüri, organizasyon; başlık, yer tutuculu metin, iki imzacı, sürüm), `Certificate` (benzersiz numara `BAUN-<yıl>-<6 hane>` veritabanı dizisinden, 20 karakter base32 doğrulama kodu, dondurulmuş içerik, SHA-256 içerik özeti, iptal bilgisi). Kısmi unique: şablon + kişi + ayrıntı başına tek **geçerli** belge; CHECK: iptal ↔ iptal tarihi.
- **Hak sahipleri** sunucuda hesaplanır: katılım → takımda yer alan katılımcılar; eğitim devamı → `minAttendanceRate` eşiği; ödül → ödül alan oyunun takım üyeleri (ödül adı belgede); diğerleri → etkinlik rolü. Geçerli belgesi olana ikinci kez verilmez.
- **PDF** (`pdf-lib` + gömülü Liberation Sans, Türkçe karakterli): A4 yatay, etkinlik tema rengi, imzacılar, belge no, doğrulama adresi ve QR. İptal edilen belgede "İPTAL EDİLDİ" damgası. PDF yalnızca belge sahibi ve organizatöre (`/certificates/[id]/pdf`).
- **İptal**: gerekçe zorunlu (≥10 karakter), denetim kaydı ve kişiye bildirim; iptalden sonra düzeltilmiş belge yeni numarayla verilebilir. Şablon değişikliği verilmiş belgeyi değiştirmez.
- **Genel doğrulama** (`/verify`, `/verify/[kod]`): numara veya kodla; yalnızca belgede yazan bilgiler, geçerlilik/iptal durumu ve içerik özeti gösterilir. Menüde "Belge doğrulama" etkin. Kişisel panelde "Belgelerim".
- **Seed**: arşivlenmiş 2025 kampına katılım ve ödül belgeleri (biri iptal edilmiş).
- **Doğrulama**: Vitest 27 dosya, 173 test; Playwright 41 test (tam koşu: 40 + düzeltilen sertifika testi ayrıca 3/3).

## Aşama 6d — Sponsor, bütçe, kaynak ve organizasyon ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 12.

- **Migration `sponsors_budget_resources`**: `Sponsor` (nakdi/ayni/ikisi, tutar Decimal, logo, genel sitede gösterme), `BudgetCategory` (gelir/gider, planlanan tutar), `BudgetTransaction` (silinmez, gerekçeyle iptal), `Equipment` (kurum envanteri, seri no unique), `EquipmentAllocation` (etkinliğe/takıma/kişiye, iade), `WorkspaceAllocation` (takım başına), `CateringPlan`, `OrganizationTask`. CHECK: pozitif tutar/adet, https web adresi, iptal ↔ iptal tarihi, tamamlandı ↔ tamamlanma tarihi; etkin sponsor/kategori adlarında kısmi unique.
- **Sponsor ve bütçe** (`/admin/events/[id]/sponsors`): sponsor kayıtları ve logo (sharp ile WebP), kategori bazında plan/gerçekleşen, aşım vurgusu, gelir/gider kaydı ve iptali, özet (gelir, gider, eğitmen hakedişleri ayrı satır, bakiye, sponsor taahhüdü/tahsilatı). Tutarlar Decimal; Türkçe giriş ("1.250,50", "4.500") desteklenir.
- **Kaynaklar ve ikram** (`/admin/events/[id]/resources`): envanterden tahsis (ekipman satırı kilitlenir; eş zamanlı tahsislerde stok aşılamaz), iade (arşivde de), takım çalışma alanı (takıma bildirim), yemek/ikram planı ve tahmini maliyet.
- **Organizasyon görevleri** (`/admin/events/[id]/tasks`): yalnızca etkinlik organizatörlerine atanır, atanan kişiye bildirim, durum ve gecikme, "Bana atananlar" filtresi.
- **Envanter** (`/admin/inventory`): sistem yöneticisi veya global organizatör rolü; tahsisli adedin altına düşürme ve tahsisliyken pasifleştirme engellenir.
- **Genel site**: etkinlik sayfasında ve ana sayfada (öne çıkan etkinlik) sponsor logoları; tutar bilgisi gösterilmez. Takım sayfasında çalışma alanı ve tahsisli ekipman.
- **Seed**: Kış Game Jam'e kurgusal sponsorlar, bütçe kayıtları (biri iptal), envanter, çalışma alanları, ikram planı ve görevler.
- **Doğrulama**: Vitest 30 dosya, 179 test; Playwright 45 test (tam koşu geçti; jüri E2E testi iki koşuda zaman aşımıyla düştü, tek başına ve üçüncü tam koşuda geçti; kararsız test olarak not edildi).

## Aşama 6e — Etkinlik arşivi ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 13.

- **Arşivlemeye hazırlık**: tamamlanmış ve yayındaki etkinliğin yönetim ekranında açık işler listelenir. Arşivden sonra değiştirilemeyecek kayıtlar (onay bekleyen süre bildirimi, bekleyen hakediş, onay bekleyen oyun/medya, çözülmemiş içerik bildirimi) arşivlemeyi **engeller**; taslak değerlendirme, yayınlanmamış sonuç, iade edilmemiş ekipman, açık görev, sertifika ve bütçe kaydı eksikliği uyarıdır. Kontrol, etkinlik satırı kilitliyken aynı transaction'da yapılır.
- **Salt okunur arşiv**: eğitim, yoklama (QR dahil) ve hakediş servisleri de artık arşivlenmiş etkinlikte değişikliği reddeder (diğer modüller zaten `lockEditableEvent` kullanıyordu). Ekipman iadesi istisnadır.
- **Genel arşiv sayfası**: etkinlik kendi temasıyla; özet sayılar (katılımcı, eğitim, eğitim saati, takım, teslim edilen oyun, fotoğraf/video), yayınlanmış takımlar (ad, üye sayısı, yayındaki oyun; kişi adı yok), sonuçlar, oyunlar, galeri, sponsorlar. Liste sayfası zaten arama, yıl ve güncel/geçmiş filtresi sunuyordu.
- **Doğrulama**: Vitest 31 dosya, 181 test; Playwright 46 test geçti.

## Aşama 6f — Yönetim paneli ve raporlar ✅ (22 Aralık 2026)

Gereksinim listesindeki Aşama 14.

- **Etkinlik raporu** (`/admin/events/[id]/reports`): başvuru (durum, kategori, fakülte, sınıf, kabul oranı, tekrar başvuru), kabul daveti sonuçları, eğitim sayısı/saati, ortalama devam ve şart altında kalanlar, hakediş, takım, teslim, jüri tamamlanma, halk oyu, bütçe ve kategoriye göre gider. Grafikler sunucuda üretilen tek renkli yatay çubuklar; her grafik aynı zamanda erişilebilir bir tablodur. Yalnızca toplamlar; kişisel veri yok.
- **Dışa aktarma**: CSV (Excel'de Türkçe karakterli açılır, formül enjeksiyonu kaçışlı) ve PDF özet (pdf-lib, gömülü font).
- **Yıllık karşılaştırma** (`/admin/reports`): yönetilen yayınlanmış/arşivlenmiş etkinlikler; her ölçü ayrı grafik (tek eksen), tablo ve CSV.
- **Genel bakış**: yayındaki ilk üç etkinlik için süreç özeti kartı.
- **Doğrulama**: Vitest 33 dosya, 184 test; Playwright 48 test geçti.

## Aşama 7 — Kontrol, güvenlik, kabul testleri ve belgeler ✅ (22 Aralık 2026)

- ✅ 15 Yapılandırma: üretimde zayıf/yer tutucu gizli anahtar reddedilir (`src/lib/env.ts`), `docs/CONFIGURATION.md`.
- ✅ 16 Güvenlik: açık yönlendirme düzeltildi (`safeNextPath`), `docs/THREAT_MODEL.md`, `docs/SECURITY_REPORT.md`.
- ✅ 17 Kabul testleri: 24 senaryonun tamamı testle eşlendi (`docs/TEST_REPORT.md`); eksik 5 senaryo `tests/integration/acceptance.test.ts`. Başarısız e-postalar için yönetici "yeniden dene" (/admin/email-templates → Gönderim kuyruğu).
- ✅ 18 Arayüz kontrolü: 6 rolle 367 sayfa tarandı (kırık bağlantı, 500, konsol hatası yok); mobil 390 px'te yatay taşma yok; açık/koyu tema ve klavye odağı kontrol edildi. Geri alınamaz 6 işleme onay penceresi eklendi (sonuç yayını, takım kesinleştirme ve yayını, toplu jüri ataması, duyuru yayını, devam uyarısı). "Geçersiz origin" gibi 403 hataları artık "hesabınız aktif değil" diye gösterilmiyor.
- ✅ 19 Demo verisi ve belgeler: seed'e 36 sentetik başvuru ve davet geçmişi eklendi (raporlar ve tekrar başvuru için). Yeni belgeler: REQUIREMENTS_TRACE, DATA_MODEL, AUTHORIZATION, API, DEPLOYMENT, BACKUP, LIMITATIONS, TEST_REPORT; README güncellendi.

## Aşama 8 — Renkli tema ve kalan özellikler ✅ (23 Aralık 2026)

Proje sahibinin isteği: temayı biraz daha renkli yapmak ve eksik kalan özellikleri tamamlamak.

- **Tema**: beş seviye rengi; aşama haritası, sayaç, bölüm zeminleri, menü ikonları ve aşama rozetleri (DESIGN_SYSTEM.md §16). Kontrast testle korunuyor.
- **Yükleme**: profil fotoğrafı, etkinlik logosu/kapağı/maskotu, eğitim materyali dosyası.
- **Raporlar**: beş dışa aktarmada `.xlsx`, etkinlik raporunda günlük başvuru grafiği.
- **İşletim**: isteğe bağlı S3 sürücüsü, kişisel veri saklama süresi (varsayılan kapalı), sahipsiz dosya temizliği, ilk yönetici komutu.
- **Migration `material_files_retention`**: `TrainingMaterial` dosya alanları, `Application.anonymizedAt`.
- **Doğrulama**: Vitest 41 dosya, 226 test; Playwright 50 test geçti.

## Aşama 8b — Gece kampüsü teması ve tek adımda başvuru ✅ (24 Aralık 2026)

Proje sahibinin geri bildirimi: seviye renkleri beğenilmedi, dinozorlar her yerde aynı olmalı, başvurudaki doğrulama bağlantısı kalkmalı.

- **Tema**: beş seviye rengi kaldırıldı. Renk artık sahneden geliyor: aynı kampüs görselinden kesilen bölümler, gece ve alacakaranlık zemini, lamba ışığı (DESIGN_SYSTEM.md §16).
- **Dinozor**: üç farklı çizim vardı; hepsi `AnimatedDino` + `dino-sheet.webp` oldu, eski iki çizim ve kullanılmayan bileşenler silindi. `tests/unit/mascot.test.ts` yeni bir çizim eklenirse uyarır.
- **Başvuru**: form doğrudan açılır, kontroller gönderimde yapılır, takip bağlantısı e-postayla gelir. Migration `application_without_email_step`: `Application.emailVerifiedAt` boş olabilir.
- **Başvuru listesi**: ad, öğrenci numarası ve e-posta araması; kategori, öğrencilik, durum ve fakülte filtresi.
- **Taslak ön izleme**: `/events/[slug]/preview`, yalnızca etkinliğin organizatörü ve sistem yöneticisi.
- **Doğrulama**: Vitest 42 dosya, 226 test; Playwright 51 test geçti.

## Aşama 9 — Ödev tamamlama ✅ (26 Aralık 2026)

Proje sahibinin isteği: dönem projesi metnindeki eksikleri ve örnekleri tamamlamak; canlıya almayı en sona bırakmak.

- **Özellikler, örnek veri, ölçüm**: CHANGELOG.md 1.0.0 ve REQUIREMENTS_TRACE.md "Dönem projesi metni" bölümü.
- **Geri bildirim**: başlamamış yarışmanın sayfasında takım, oyun ve galeri görünmez; ziyaretçi etiketi gerçek aşamayı yazar; SSS kutuları görselle aynı hizada; örnek duyuru kaldırıldı.
- **Migration'lar**: `spec_gaps`, `payment_approval`.
- **Doğrulama**: Vitest 247 test, Playwright 56 test geçti; PERFORMANCE_REPORT.md.

## Sonraki adımlar (proje sahibinin kararına bağlı)

1. Kurum sunucusu, alan adları ve SMTP hazırlanınca DEPLOYMENT.md'ye göre canlıya alma. **Bu yapılmadı.**
2. Kurumun kişisel veri saklama süresini belirleyip `DATA_RETENTION_MONTHS` olarak yazması; birden çok sunucu kullanılacaksa S3 deposu seçilmesi.
3. Prisma 8 kararlı sürümü çıkınca yükseltme (npm audit bulguları).
