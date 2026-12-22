# Geliştirme Planı

Durum işaretleri: ✅ tamamlandı · 🔄 devam ediyor · ⏳ bekliyor (onay bekleniyor)

> Kural: Her aşama sonunda rapor verilir ve **proje sahibinin onayı olmadan bir sonraki aşamaya geçilmez.**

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

- Tam genişlikte özgün gece kampüsü görseli; başlık, tarih, konum ve başvuru durumu canlı HTML olarak sahne üzerine yerleştirildi. Görsel `public/images/gamejam-campus.webp`; mevcut etkinlik kapağı ve özel maskot desteği korundu.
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
- Üniversite e-postasına tek kullanımlık 30 dakikalık bağlantı; GET bağlantıyı tüketmez, açık doğrulama işlemi gerekir. Ayrı hashlenmiş 24 saatlik HttpOnly oturum; etkinlik bazlı erişim ve çıkışta iptal. E-posta bağlantısı istekleri DB üzerinden sınırlandırılır.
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

## Aşama 3 — Eğitim kampı ⏳

Kullanıcı dashboard'unun genişletilmesi, profil, Training/TrainingInstructor/TrainingMaterial/soru-cevap/geri bildirim, AttendanceSession (QR, süre), Attendance (unique(sessionId, userId)), AttendanceHistory, InstructorRate, TrainingDurationApproval, InstructorPayment (Decimal, onay anında ücret dondurma).

## Aşama 4 — Game Jam ⏳

CreativeInputField/CreativeInput, Team/TeamMember (etkinlik başına tek aktif takım kısıtı), TeamGenerationHistory, takım çalışma alanı (görev, Devlog, destek), GameJam (tema yayın zamanı), Game/GameSubmission/GameAsset (sürüm, son teslim kilidi, izole HTML5 origin).

## Aşama 5 — Değerlendirme ve sonuç ⏳

JuryAssignment, EvaluationCriterion (ağırlık toplamı doğrulaması), Evaluation/EvaluationScore (unique(juryId, gameId), onay sonrası kilit), Award, sonuç yayın tarihi, PublicVote (mükerrer oy engeli).

## Aşama 6 — Tamamlayıcı modüller ⏳

Duyuru/bildirim, medya/galeri, sertifika (benzersiz numara, QR, iptal), sponsor, bütçe/kaynak, raporlar (Recharts, CSV/Excel), arşiv.

## Aşama 7 — Test ve canlıya alma ⏳

Güvenlik ve performans testleri, ER diyagramı, yetki matrisi, API dokümantasyonu, tehdit analizi, yedekleme/geri yükleme, HTTPS ile yayın.

Son görsel düzeltme: kullanıcı ekran görüntüsüne göre imleç 36 px koyu dolgulu, beyaz çerçeveli ve hafif parıltılı oyun oku oldu; bağlantılarda camgöbeği parıltı kullanılır. Header/footer/oturum ekranlarındaki ortak BrandLogo eski SVG yerine yeni özgün dinozorun sabit karesini kullanır.
