# Mimari

> Bu belge projenin teknik kararlarını ve gerekçelerini tutar. Yeni bir karar alındığında güncellenir.

## 1. Genel yaklaşım: modüler monolit

Tek bir Next.js (App Router) uygulaması; herkese açık site, kullanıcı paneli ve yönetim paneli aynı kod tabanında, aynı veritabanı ve ortak bileşenlerle çalışır. Ayrı backend, mikroservis, Redis veya kuyruk sunucusu yoktur. İş mantığı `src/modules/<modül>` altında, Next.js'ten bağımsız (saf TypeScript + Prisma) yazılır; bu sayede servisler doğrudan entegrasyon testleriyle sınanabilir.

```
Tarayıcı ──► Next.js (proxy.ts: yalnızca iyimser yönlendirme)
               │
               ├─ app/(public|auth|panel|admin)  ── Server Component sayfalar (yalnızca okuma + render)
               │        │
               │        └─ actions.ts (server action) ── Zod şeması ile doğrula ── yetki kontrolü ── service
               │
               ├─ app/api/auth/[...all]  ── Better Auth handler
               │
               └─ src/modules/<modül>/
                      schemas.ts   (Zod: frontend ve backend ortak)
                      service.ts   (iş kuralları, transaction, audit log)
                      queries.ts   (okuma sorguları; sayfalama, filtre)
                      actions.ts   (server action'lar: ince katman)
                                       │
                                  src/lib/db.ts (Prisma Client + pg adapter) ──► PostgreSQL
```

### Katman kuralları

| Katman | Yer | Kural |
|---|---|---|
| Sayfa / bileşen | `src/app/**`, `src/components/**` | Prisma'yı doğrudan import etmez. Veriyi `modules/*/queries.ts` üzerinden alır. |
| Server action | `src/modules/*/actions.ts` | `"use server"`. Girişi Zod ile doğrular, oturumu alır, servisi çağırır, `ActionResult` döner. İş kuralı içermez. |
| Şema | `src/modules/*/schemas.ts` | Zod. React Hook Form tarafında da aynı şema kullanılır. |
| Servis | `src/modules/*/service.ts` | İş kuralları, durum geçişleri, transaction, audit log. Yetki kontrolünü kendisi yapar (çağırana güvenmez). |
| Sorgu | `src/modules/*/queries.ts` | Okuma ve listeleme. Yetki filtresi (ör. organizatörün yalnızca kendi etkinlikleri) sorguya dahildir. |
| Yetkilendirme | `src/lib/authorization.ts` | Rol, etkinlik ve sahiplik kontrolleri tek yerde. |

Ayrı bir "repository" sınıfı katmanı oluşturulmadı: Prisma zaten tipli bir veri erişim katmanıdır. `queries.ts` okuma tarafını, `service.ts` yazma tarafını toplar. Bu, gereksinimdeki "her basit CRUD için gereksiz sınıf oluşturma" kuralına uyar.

## 2. Teknoloji sürümleri ve gerekçeleri

| Paket | Sürüm | Not |
|---|---|---|
| Next.js | 16.5.1 | Güncel kararlı. Cache Components + Partial Prefetching varsayılan açık (bir sonraki majörde zorunlu olacak). Middleware'in yeni adı `proxy.ts`. |
| React | 19.3 | Next 16 ile gelen sürüm. |
| TypeScript | 5.9.3 | TypeScript 7 yayınlandı ancak `eslint-config-next` henüz `<6.1` destekliyor; uyumluluk için 5.9 seçildi. |
| Prisma | 7.10.1 | 8.x henüz RC (`latest` etiketi RC'yi gösteriyor) ve Better Auth `^7` destekliyor. Prisma 7: `prisma-client` üreticisi, `prisma.config.ts` ve `@prisma/adapter-pg` sürücü adaptörü. |
| Better Auth | 1.7.30 | Prisma adaptörü, e-posta+şifre, veritabanı tabanlı rate limit, tek kullanımlık sıfırlama token'ları. |
| Tailwind CSS | 4.3 | CSS-first yapılandırma (`globals.css` içinde `@theme`). |
| shadcn/ui | elle eklendi | Bileşen kaynağı projeye kopyalanır (Radix UI + CVA + tailwind-merge). Bu ortamda `ui.shadcn.com` erişimi engelli olduğundan CLI kullanılamadı; bileşenler shadcn kalıbıyla elle yazıldı, `components.json` ile ileride CLI'dan eklemeye uygun. |
| Zod | 4 | Ortak doğrulama. |
| React Hook Form | 7 + `@hookform/resolvers` | İstemci form yönetimi. |
| Nodemailer | 10 | Ortak e-posta servisi. |
| Vitest | 5 | Birim + entegrasyon (gerçek PostgreSQL test veritabanı). |
| Playwright | 1.65 | E2E. |

Henüz eklenmeyenler (ilgili aşamada eklenecek): Recharts (raporlar), S3 SDK (dosya yükleme modülü).

## 3. Kimlik doğrulama

- **Better Auth**, e-posta + şifre. `disableSignUp: true` — genel kayıt ekranı yoktur.
- Hesapları sistem yöneticisi oluşturur. Oluşturulan hesabın şifresi yoktur; kullanıcıya **72 saat geçerli, tek kullanımlık** aktivasyon bağlantısı gönderilir. Aktivasyon, Better Auth'un şifre sıfırlama akışını kullanır (token `verification` tablosunda saklanır, kullanılınca silinir); ilk şifre belirlendiğinde credential hesabı oluşturulur ve e-posta doğrulanmış sayılır.
- Şifre sıfırlama token'ı 1 saat geçerlidir. Şifre sıfırlanınca kullanıcının tüm oturumları iptal edilir.
- Oturum: veritabanında saklanır, cookie `HttpOnly`, `SameSite=Lax`, üretimde `Secure` (Better Auth varsayılanı, `__Secure-` öneki).
- Pasif kullanıcı (`isActive=false`) giriş yapamaz (oturum oluşturma hook'u engeller) ve pasifleştirildiği anda tüm oturumları silinir.
- Rate limit: Better Auth'un yerleşik limiti, **veritabanı depolamalı** (birden fazla sunucu örneğinde de tutarlı). Giriş ve şifre sıfırlama için sıkı kurallar.
- CSRF: Better Auth origin kontrolü + server action'larda Next.js'in Origin/Host kontrolü.

## 4. Yetkilendirme modeli

Üç seviye:

1. **Global rol** — `UserRole` tablosu. Şu an yalnızca `SYSTEM_ADMIN` global roldür.
2. **Etkinlik rolü** — `EventMembership (eventId, userId, role)`. Bir kullanıcı bir etkinlikte birden fazla role, farklı etkinliklerde farklı rollere sahip olabilir.
3. **Kaynak sahipliği** — kaydın `userId` alanı oturumdaki kullanıcıyla karşılaştırılır (ör. profil, ileride başvuru/takım).

`VISITOR` bir veritabanı rolü değildir: oturumu olmayan kullanıcıdır.

`src/lib/authorization.ts` içindeki fonksiyonlar:

| Fonksiyon | Açıklama |
|---|---|
| `getCurrentActor()` | Oturumdaki aktif kullanıcı + global roller (yoksa `null`). |
| `requireActor()` | Oturum yoksa `UnauthorizedError`. |
| `isSystemAdmin(actor)` | Global rol kontrolü. |
| `hasEventRole(actor, eventId, roles)` | SYSTEM_ADMIN her zaman geçer; diğerleri için üyelik sorgusu. |
| `requireEventRole(actor, eventId, roles)` | Yetki yoksa `ForbiddenError`. |
| `requireOwnerOr(actor, ownerId, …)` | Kaynak sahipliği. |

Menülerin gizlenmesi yalnızca kullanıcı deneyimidir; her server action ve sorgu bu fonksiyonlarla kontrol edilir. Yetkisiz kaynak isteklerinde, kaydın varlığını sızdırmamak için "bulunamadı" döndürülür (IDOR/BOLA).

### Faz 1 yetki matrisi

| İşlem | SYSTEM_ADMIN | ORGANIZER (o etkinlikte) | Diğer roller |
|---|---|---|---|
| Yönetim paneline giriş | ✓ | ✓ | ✗ |
| Kullanıcı oluştur/düzenle/pasifleştir, global rol | ✓ | ✗ | ✗ |
| Etkinlik oluştur / kopyala | ✓ | ✗ | ✗ |
| Etkinliği görüntüle/düzenle (genel, tarih, ayar, tema, SSS) | ✓ | ✓ (yalnızca kendi etkinliği) | ✗ |
| Yayın durumu değiştir (yayınla/taslağa al/arşivle) | ✓ | ✓ (arşivden çıkarma hariç) | ✗ |
| Operasyonel aşamayı ilerlet | ✓ | ✓ | ✗ |
| Aşamayı geri al | ✓ | ✗ | ✗ |
| Ekip ataması (INSTRUCTOR, ASSISTANT_INSTRUCTOR, JURY) | ✓ | ✓ | ✗ |
| ORGANIZER ataması | ✓ | ✗ | ✗ |
| Kullanıcı paneli (`/dashboard`) | ✓ | ✓ | ✓ (giriş yapmış herkes) |

## 5. Veritabanı (Aşama 1)

Tüm kimlikler UUID (`@db.Uuid`). Tüm zaman alanları `timestamptz` (UTC). Tablolar `snake_case` çoğul isimlerle eşlenir.

```
User 1─* UserRole                 (global roller; unique(userId, role))
User 1─* EventMembership *─1 Event (etkinlik rolleri; unique(eventId, userId, role))
User 1─* Session, Account          (Better Auth)
Verification, RateLimit            (Better Auth)
Event 1─1 EventSettings            (kontenjan, iletişim)
Event 1─1 EventTheme               (renkler, logo/kapak URL)
Event 1─* EventFaq                 (sıralı SSS)
Event *─1 Event (copiedFrom)       (hangi etkinlikten kopyalandığı)
AuditLog *─1 User (actor), *─1 Event (opsiyonel)
```

### Önemli kararlar

- **`Role` tablosu yerine `Role` enum'ı.** Roller sabit ve kodda davranışa bağlıdır (her rolün yetkisi kodla tanımlı). Yalnızca kod ve ad içeren bir tablo, enum ile aynı işi yapan gereksiz bir tablo olurdu. Roller ve Türkçe etiketleri `src/config/roles.ts` içinde. Bu nedenle gereksinimdeki `Role` + `UserRole` ikilisi `Role` enum + `UserRole` tablosu olarak modellendi.
- **Yayın durumu (`publishStatus`) ve operasyonel aşama (`phase`) ayrı alanlar.** Geçişler `src/modules/events/lifecycle.ts` içinde saf fonksiyonlarla tanımlanır ve test edilir.
  - Yayın: `DRAFT → PUBLISHED`, `PUBLISHED → DRAFT`, `PUBLISHED → ARCHIVED`, `ARCHIVED → PUBLISHED` (yalnızca sistem yöneticisi). Yayınlamak için tarih alanlarının dolu ve tutarlı olması gerekir. Arşivlemek için aşama `COMPLETED` olmalıdır.
  - Aşama: yalnızca bir sonraki aşamaya ilerlenebilir; bir aşamaya girmek için o aşamanın tarih koşulu sağlanmalıdır (ör. `APPLICATION` aşamasına başvuru açılış tarihinden önce geçilemez). Geri alma yalnızca sistem yöneticisi tarafından ve bir adım yapılabilir. İleriki aşamalarda iş akışı koşulları (ör. kabul listesi kesinleşmeden katılım onayına geçilemez) aynı fonksiyona eklenecek.
  - Durum değişikliklerinde iyimser eş zamanlılık kontrolü: güncelleme `WHERE id = ? AND phase = <beklenen>` ile yapılır; iki yönetici aynı anda değiştirirse ikincisi hata alır.
- **Tarih tutarlılığı** hem Zod şemasında hem servis katmanında, hem de veritabanında `CHECK` kısıtlarıyla korunur (başvuru açılışı < kapanışı ≤ etkinlik başlangıcı < bitişi).
- **Ayarlar tipli kolonlarda.** `EventSettings` gelecekte JSON çöplüğüne dönüşmemesi için tipli kolonlarla genişletilir; ileriki modüllerin dinamik yapıları (form alanları, kriterler) kendi tablolarında tutulacak.
- **Etkinlik kopyalama:** ayarlar, tema ve SSS kopyalanır; ekip, başvuru, katılımcı, ödeme, değerlendirme kopyalanmaz. Yeni etkinlik `DRAFT` + `PRE_APPLICATION` başlar, tarihler boş gelir (eski tarihler yeni etkinlik için anlamsızdır). Kopya kendi satırlarına sahip olduğu için eski etkinliğin teması/ayarları yeni etkinlikten etkilenmez.
- **Fiziksel silme yok:** kullanıcılar pasifleştirilir, etkinlikler arşivlenir. Etkinlik üyelikleri ve SSS kayıtları için silme serbesttir (geçmiş değeri yok) ve audit log'a yazılır.
- **AuditLog:** kim, ne zaman, hangi etkinlikte, hangi kayıtta, hangi işlemi yaptı; önceki/sonraki değerler `metadata` (JSON) içinde. Kritik durum değişikliği ile aynı transaction içinde yazılır.
- **Para alanları** (ileriki aşama) `Decimal(12,2)`.

### Aşama 2.2 eklemeleri
- `EventTheme` genişletildi (sahne renkleri, `displayFont` enum'u, `mascotImageUrl`); yeni renkler için CHECK kısıtı, maskot adresi için https kısıtı. Var olan satırlar 2026 paletini varsayılan olarak alır.
- `EventMembership.isPublic` (varsayılan `false`): ekip üyesinin herkese açık sitede gösterilmesi. Değişiklik `event.member_visibility_changed` denetim kaydıyla yapılır.
- Herkese açık okuma `modules/events/queries.ts` → `getHomePageData(now)`: yalnızca `PUBLISHED`/`ARCHIVED`, yalnızca herkese açık alanlar (`select` ile); öne çıkan etkinlik seçimi saf fonksiyonlarda (`modules/events/public.ts`).
- Henüz olmayan modüllere bağlanma noktaları `config/features.ts` bayraklarıyla kapalı tutulur.

## 6. Arayüz yapısı

| Route group | URL | Layout |
|---|---|---|
| `(public)` | `/` | Üst menü + footer. Faz 2'de ana sayfa, etkinlik listesi ve detayı. |
| `(auth)` | `/login`, `/forgot-password`, `/reset-password` | Ortalanmış tek kart. |
| `(panel)` | `/dashboard` | Role göre sidebar, mobilde açılır menü, kullanıcı menüsü. |
| `(admin)` | `/admin/**` | Sade sidebar, etkinlik seçici, sekmeli düzenleme ekranları. |

- Next.js 16 Cache Components açık: oturum okuyan her bileşen `<Suspense>` içindedir. Kişisel veriler `use cache` ile **önbelleğe alınmaz**.
- `proxy.ts` yalnızca oturum cookie'si yoksa `/login`'e yönlendiren iyimser bir kontroldür; asıl yetki kontrolü sunucu tarafında yapılır.
- Tema: `next-themes` ile açık/koyu/sistem. Renkler CSS değişkenleri (`globals.css`). Etkinliğe özel renkler `EventTheme`'den CSS değişkeni olarak enjekte edilecek (Faz 2). Görsel kimlik, palet ve `EventTheme` genişleme planı: `docs/DESIGN_SYSTEM.md`.
- Biçimlendirme: `src/utils/format.ts` — `tr-TR` yereli ve `Europe/Istanbul` saat dilimi. `datetime-local` girdileri Türkiye saati olarak yorumlanıp UTC'ye çevrilir.

## 7. Hata yönetimi

- `src/lib/errors.ts`: `AppError` (kullanıcıya gösterilebilir Türkçe mesaj + kod), `NotFoundError`, `ForbiddenError`, `UnauthorizedError`, `ValidationError`, `ConflictError`.
- Server action'lar `runAction()` sarmalayıcısı ile çalışır: `AppError` mesajı kullanıcıya iletilir; beklenmeyen hata sunucu loguna yazılır, kullanıcıya genel bir mesaj gösterilir. Prisma benzersizlik ihlali (`P2002`) anlamlı bir `ConflictError`'a çevrilir. Stack trace veya veritabanı mesajı istemciye gönderilmez.

## 8. E-posta

- `src/lib/mail.ts`: tek `sendMail()` fonksiyonu. SMTP ayarları ortam değişkenlerinden okunur.
- Geliştirmede `SMTP_HOST` tanımlı değilse e-posta **gönderilmez**, içeriği sunucu konsoluna yazılır (açıkça loglanır; başarılı gönderim gibi gösterilmez). Üretimde SMTP zorunludur (`env.ts` doğrular).
- Faz 1'de e-posta isteğin içinde gönderilir ve hatası ana işlemi geri almaz (kullanıcı oluşturulur, hata audit log'a yazılır, yönetici "aktivasyon bağlantısını yeniden gönder" ile tekrar dener). Başvuru/kabul e-postalarının geleceği Faz 2'de PostgreSQL tabanlı kalıcı outbox (`BackgroundJob`/`EmailLog`) ve worker eklenecek.

## 9. Güvenlik başlıkları

`next.config.ts` içinde: `Content-Security-Policy` (temel), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, üretimde `Strict-Transport-Security`. `poweredByHeader: false`.

## 10. Ortamlar

| Ortam | Veritabanı | Dosya |
|---|---|---|
| Geliştirme | `gamejam_dev` | `.env` |
| Test | `gamejam_test` | `.env.test` (Vitest ve Playwright). Test yardımcıları adı `_test` ile bitmeyen veritabanında çalışmayı reddeder. |
| Üretim | ayrı sunucu | ortam değişkenleri |

`APP_ENV` dağıtım ortamını belirtir (`NODE_ENV`, `next build` sırasında her zaman `production` olduğu için ayrı tutulur). `APP_ENV=production` iken SMTP ve `https` `APP_URL` zorunludur; Secure cookie `APP_URL` https ise açılır.


## Başvuru altyapısı — 8 Aralık 2026

- `modules/applications`: paylaşılan Zod şemaları, sunucu sorguları, servislerde iş kuralları ve rol/etkinlik/kaynak kontrolü, ince server action katmanı. UI Prisma istemcisi kullanmaz. Aday erişimi, mevcut personel Better Auth oturumundan bağımsızdır.
- `ApplicationAccess`: doğrulama bağlantısının SHA-256 özeti (30 dakika), tek kullanımdan sonra farklı rastgele oturumun özeti (24 saat). Cookie HttpOnly, SameSite=Lax, HTTPS'de Secure ve etkinlik yolu kapsamında; çıkış DB oturumunu da iptal eder. Başvuru e-postası cookie'deki doğrulanmış erişimden alınır, form girdisine güvenilmez.
- `Application`: `unique(eventId,email)` ve `unique(eventId,studentNumber)`. Başvuru/güncelleme/inceleme/sonuç işlemleri etkinlik satırını kilitler. `version` eski ekranın yeni veriyi ezmesini engeller. Dosya değişimi veya öğrencilik bilgilerindeki değişim manuel öğrencilik kontrolünü tekrar beklemeye alır. E-posta sahipliği aktif öğrencilik kanıtı değildir; OBS entegrasyonu yapılmaz.
- `Faculty` / `Department`: ortak, yönetilebilir ve pasifleştirilebilir katalog; bölümün fakülteye aidiyeti sunucuda kontrol edilir. Başlangıç kataloğu eksiksiz değildir, aday bölümünü yazabilir; organizatör transkript üzerinden kontrol eder. `ApplicationFormField` etkinlik bazında görünürlük, tür, seçenek, sıra ve zorunluluk tutar. Yanıt alınmış alan türü değiştirilemez. Pasif alan ve dosya geçmişi silinmez.
- `StoredFile`: yalnızca başvuruya ait özel transkript sürümleri. Rastgele anahtar, SHA-256 checksum, MIME ve boyut DB'de; dosya `STORAGE_DIR` altında, `public` dışında. İlk dilim yerel kalıcı disk kullanır; birden çok sunucuda paylaşılan kalıcı disk gerekir. Dosya + DB yedeği beraber alınmalıdır. Yalnızca transaction başarısızlığında o isteğin yeni geçici dosyası temizlenir. Çökme sonrası yetim dosya temizleme/saklama politikası sonraki iştir. PDF kontrolleri tam parser veya antivirüs değildir; özel indirme `attachment`, `no-store`, `nosniff`, CSP sandbox ile yapılır.
- `EmailOutbox`: ana işlemle aynı transaction içinde tekil iş anahtarıyla kayıt. Ayrı `src/jobs/email-worker.ts` işçisi `FOR UPDATE SKIP LOCKED` ile talep eder, 5 dakika sonra terk edilmiş kilidi devralabilir. Beş deneme ve gecikmeli yeniden deneme. SMTP sonucu ayrı tutulur; geliştirmede yalnızca günlüğe yazılan iş `SENT` olmaz. SMTP'nin kabulünden sonra süreç çökerse tekrar gönderim mümkündür (en az bir kez teslim yaklaşımı). İşçi ayrıca çalıştırılmalıdır, Next isteğine bağlı değildir.
- Başvuru sonucu aday değerlendirme / katılım onayı aşamasında bireysel olarak yayınlanır. Kabulde manuel öğrencilik doğrulaması ve kategori kontenjanı kontrol edilir. Bu, oyunların jüri sonucundan ayrıdır. Ağırlıklı aday değerlendirme, otomatik sıralama, davet ve katılım onayı modülü sonraki dilimdedir.
- `application_foundation` migration'ı eklemelidir; var olan kullanıcı/etkinlik verileri korunur. Tam demo seed mevcut geliştirme veritabanında yeniden çalıştırılmaz. `db:catalog` başlangıç kayıtlarını upsert ile ekler, mevcut ayarları ve pasifleştirmeleri korur. Yalnızca açık `--enable-open-events` bayrağı yayındaki APPLICATION etkinliklerinin başvuru ayarını açar ve değişimi denetim kaydına yazar.


## Başvuru akışı düzeltmesi — formdan sonra kod doğrulama

Bu karar, önceki dilimin form öncesi e-posta zorunluluğunun yerine geçer. `/events/[slug]/apply` ilk açılışta kişisel, akademik ve katılım bilgilerini gösterir. Hesap/giriş/bağlantı isteme önkoşulu yoktur. Eski kesin başvurular ve takip bağlantıları korunur.

- `PendingApplication` yalnızca doğrulanmamış başvuru ve geçici özel dosya metadata'sını tutar. Doğrulanmış `Application`, `StoredFile` ve `ApplicationAnswer` modelleri değiştirilmedi. Geçici veri JSON'u paylaşılan Zod şemasıyla normalize edilir; akademik aidiyet ve dinamik alanlar gönderimde ve kesinleşmede sunucuda kontrol edilir.
- 6 haneli kod `crypto.randomInt` ile üretilir. Veritabanında rastgele kayıt kimliği ve uygulama gizli anahtarıyla HMAC-SHA256 özeti tutulur; karşılaştırma sabit zamanlıdır. Kod 10 dakika, geçici kayıt 24 saat geçerlidir. Ayrı 256 bit rastgele tarayıcı yetkisi hashlenir ve HttpOnly/SameSite cookie'de taşınır; e-posta veya öğrenci numarasıyla başka tarayıcı geçici veriye erişemez.
- En fazla 5 yanlış kod; sayaç hatalı doğrulamanın transaction'ı içinde kalıcı artar, hata atılarak geri alınmaz. Yeniden gönderme 60 saniyeden önce ve 5 gönderim sınırında engellenir; yanlış deneme sayısı sıfırlanmaz. Kilitlenmiş geçici kayıt 24 saatte temizlendikten sonra yeniden başvuru yapılabilir. Aynı tarayıcıdan tekrar gönderim, eski payload/dosyayı değiştirmez veya yeni kayıt oluşturmaz.
- Başlangıç, yeniden gönderme ve kod onayı yayın/aşama/tarih/izinli alan adı kontrollerini yapar. Kod onayı aynı etkinlik kilidi altında kesin başvuruyu, dosya ve yanıtlarını, e-posta erişim oturumunu ve güvenli takip e-postasını atomik oluşturur. Dosya checksum'ı yeniden kontrol edilir. Geçici kayıt bu transaction'da kaldırılır. E-posta doğrulanmadan değerlendirme tablolarına kayıt girmez. Kontenjan ancak mevcut kabul servisinde kontrol edilir; kod doğrulaması kontenjan ayırmaz.
- İşçi dakikada bir süresi dolan geçici kayıtları ve dosyalarını temizler. Dosya silme başarısızsa DB kaydı korunur ve sonraki turda tekrar denenir. Çökme sonucu DB kaydı olmadan kalan 24 saatten eski PDF'ler, hem kesin hem geçici dosya referansları kontrol edilerek temizlenir. Kesin başvurular ve dosyaları bu temizliğe dahil değildir. Bu, proje sahibinin geçici veriler için açık silme talebidir; kalıcı veri koruma kuralının kapsamını genişletmez.
- SMTP hatası form kaydını silmez; outbox tekrar dener ve aday yeni kod isteyebilir. SMTP yokken yalnızca localhost ve geliştirme/test ortamında özel `STORAGE_DIR/local-mail/*.json` dosyaları oluşturulur; kod/bağlantı kullanıcı arayüzüne veya genel HTTP rotasına çıkmaz. Üretimde SMTP ve HTTPS zorunludur, test posta kutusu ve doğrulama atlama yoktur. Test posta kutusundaki dosyalar geliştirici tarafından özel tutulmalı ve test sonrası temizlenmelidir.
- Kabul aşamasında hesap açma sonraki modüldür. Bu akış katılımcı hesabı oluşturmaz, öğrenciliği OBS üzerinden doğruladığını iddia etmez; mevcut manuel organizatör kontrolü kullanılır.
