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

Grafikler sunucuda üretilen HTML/SVG'dir (Recharts eklenmedi). `@aws-sdk/client-s3` yalnızca `STORAGE_DRIVER=s3` iken, `@vercel/blob` yalnızca `STORAGE_DRIVER=vercel-blob` iken yüklenir.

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

Tüm modülleri kapsayan güncel matris: [AUTHORIZATION.md](AUTHORIZATION.md).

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
- `ApplicationAccess`: e-postadaki kişisel takip bağlantısının SHA-256 özeti (30 gün; yeni e-posta eskisini geçersiz kılar) ve ondan bağımsız tarayıcı oturumunun özeti (24 saat, adres başına tek oturum). Başvuru için ön doğrulama gerekmez: ilk gönderim oturumu kendisi açar. `Application.emailVerifiedAt` bağlantı ilk açıldığında dolar. Cookie HttpOnly, SameSite=Lax, HTTPS'de Secure ve etkinlik yolu kapsamında; çıkış DB oturumunu da iptal eder. Güncellenecek başvuru yalnızca cookie'deki oturumdan bulunur; formdaki e-posta var olan bir başvuruyu açmaz. Bağlantı açılana kadar sahibi yanlış yazdığı adresi düzeltebilir.
- `Application`: `unique(eventId,email)` ve `unique(eventId,studentNumber)`. Başvuru/güncelleme/inceleme/sonuç işlemleri etkinlik satırını kilitler. `version` eski ekranın yeni veriyi ezmesini engeller. Dosya değişimi veya öğrencilik bilgilerindeki değişim manuel öğrencilik kontrolünü tekrar beklemeye alır. E-posta sahipliği aktif öğrencilik kanıtı değildir; OBS entegrasyonu yapılmaz.
- `Faculty` / `Department`: ortak, yönetilebilir ve pasifleştirilebilir katalog; bölümün fakülteye aidiyeti sunucuda kontrol edilir. Başlangıç kataloğu eksiksiz değildir, aday bölümünü yazabilir; organizatör transkript üzerinden kontrol eder. `ApplicationFormField` etkinlik bazında görünürlük, tür, seçenek, sıra ve zorunluluk tutar. Yanıt alınmış alan türü değiştirilemez. Pasif alan ve dosya geçmişi silinmez.
- `StoredFile`: yalnızca başvuruya ait özel transkript sürümleri. Rastgele anahtar, SHA-256 checksum, MIME ve boyut DB'de; dosya `STORAGE_DIR` altında, `public` dışında. İlk dilim yerel kalıcı disk kullanır; birden çok sunucuda paylaşılan kalıcı disk gerekir. Dosya + DB yedeği beraber alınmalıdır. Yalnızca transaction başarısızlığında o isteğin yeni geçici dosyası temizlenir. Çökme sonrası yetim dosya temizleme/saklama politikası sonraki iştir. PDF kontrolleri tam parser veya antivirüs değildir; özel indirme `attachment`, `no-store`, `nosniff`, CSP sandbox ile yapılır.
- `EmailOutbox`: ana işlemle aynı transaction içinde tekil iş anahtarıyla kayıt. Ayrı `src/jobs/email-worker.ts` işçisi `FOR UPDATE SKIP LOCKED` ile talep eder, 5 dakika sonra terk edilmiş kilidi devralabilir. Beş deneme ve gecikmeli yeniden deneme. SMTP sonucu ayrı tutulur; geliştirmede yalnızca günlüğe yazılan iş `SENT` olmaz. SMTP'nin kabulünden sonra süreç çökerse tekrar gönderim mümkündür (en az bir kez teslim yaklaşımı). İşçi ayrıca çalıştırılmalıdır, Next isteğine bağlı değildir.
- Başvuru sonucu aday değerlendirme / katılım onayı aşamasında bireysel olarak yayınlanır. Kabulde manuel öğrencilik doğrulaması ve kategori kontenjanı kontrol edilir. Bu, oyunların jüri sonucundan ayrıdır. Ağırlıklı aday değerlendirme, otomatik sıralama, davet ve katılım onayı modülü sonraki dilimdedir.
- `application_foundation` migration'ı eklemelidir; var olan kullanıcı/etkinlik verileri korunur. Tam demo seed mevcut geliştirme veritabanında yeniden çalıştırılmaz. `db:catalog` başlangıç kayıtlarını upsert ile ekler, mevcut ayarları ve pasifleştirmeleri korur. Yalnızca açık `--enable-open-events` bayrağı yayındaki APPLICATION etkinliklerinin başvuru ayarını açar ve değişimi denetim kaydına yazar.


## Aday değerlendirme ve kabul — 15 Aralık 2026

- `modules/admissions`: `ranking.ts` saf sıralama kuralları; `queries.ts` (`loadRanking`) yönetim ekranı ile yayın işleminin ortak kullandığı hesap (ekranda görülen öneri yayınlanandır); `service.ts` iş kuralları, transaction, denetim kaydı ve bildirim; `actions.ts` ince katman.
- Puanlar `ApplicationReview` / `ApplicationReviewScore` ile organizatör başına ayrı satırdır; servis yalnızca oturumdaki kişinin satırını yazar. Özel notlar yalnızca etkinlik organizatörlerine döner.
- Koltuk tanımı: `status = ACCEPTED` ve (davet yok [eski kayıt] veya `CONFIRMED` veya süresi dolmamış `INVITED`). Kabul, toplu yayın ve yedek daveti etkinlik satırını `FOR UPDATE` ile kilitler; kontenjan yalnızca bu tanımla ve transaction içinde kontrol edilir.
- Yayında sıra ve puan `Application.rankPosition/rankScore` alanlarına dondurulur; yedek daveti bu sırayı izler, sonraki kriter değişiklikleri geçmiş kararı etkilemez (kriterler zaten kilitlenir).
- Katılım onayı Better Auth oturumu değil, başvuru erişim oturumu ile yapılır. Hesap oluşturma ve üyelik aynı transaction'dadır; aktivasyon token'ı (Better Auth doğrulama kaydı) transaction'dan sonra üretilip kuyruğa alınır, hatası onayı geri almaz (denetim kaydına yazılır, yönetici kullanıcı ekranından yeniden gönderebilir).
- Süre aşımı hem işlem anında (onay/davet) hem `src/jobs/email-worker.ts` döngüsünde `expireOverdueAdmissions` ile uygulanır.
- GitHub özeti `lib/github.ts`: herkese açık REST API, 3 sn zaman aşımı, hata/limitte `null`; sayfada `<Suspense>` içinde akışla gelir.
- Herkese açık `listPublicEvents` / `getPublicEvent` yalnızca `PUBLISHED`/`ARCHIVED` kayıtları ve `select` ile herkese açık alanları okur.

## Eğitim kampı, yoklama ve hakediş — 22 Aralık 2026

- Modüller: `modules/trainings` (eğitim, materyal, soru-cevap, değerlendirme; `access.ts` eğitim erişimini tek yerde hesaplar), `modules/attendance` (`rules.ts` saf kurallar: geç kalma, QR geçerliliği, devam oranı), `modules/payments` (`calc.ts`: Decimal ile tutar ve geçerli tarife seçimi).
- **Eğitim erişimi**: sistem yöneticisi ve etkinlik organizatörü her şeyi yönetir; etkinliğin eğitmen/yardımcı eğitmenleri eğitimleri görür, atandıkları eğitimde materyal, yanıt, yoklama ve süre bildirimi yapar (organizatör de yoklama alabilir); katılımcılar görüntüler, soru sorar, değerlendirir, yoklama verir. Taslak etkinlik yalnızca organizatöre açıktır; yetkisiz erişim 404'tür.
- **QR yoklama**: 32 baytlık rastgele anahtar yalnızca üretildiği yanıtta döner; veritabanında SHA-256 özeti ve son geçerlilik saklanır. Yeni QR eskisini geçersiz kılar. Yoklama `/attend?t=` sayfasında giriş yapmış kullanıcının bilinçli buton basışıyla alınır (bağlantı önizlemesi yoklama oluşturmaz). Mükerrerlik unique(sessionId, userId) ile garanti edilir.
- **Devam oranı**: (katıldı + geç) / (başlangıcı geçmiş, iptal edilmemiş eğitimlerin oturumları − mazeretli). Eşik ve geç kalma süresi `EventSettings`'tedir.
- **Hakediş**: `InstructorRate` satırları değiştirilmez; yeni ücret yeni satırdır. Onay transaction'ı süre onayını `updateMany(status = REPORTED)` ile koşullu günceller (eş zamanlı iki onaydan biri başarısız olur), onay anına kadar eklenmiş tarifelerden eğitime özel olanı, yoksa genel olanı seçer ve tutarı `InstructorPayment`'a dondurur. Bir onaya en fazla bir iptal edilmemiş hakediş bağlanabilir (kısmi unique index). Düzeltme iptal + yeniden bildirim/onay ile yapılır; hepsi denetim kaydına yazılır.
- **CSV**: `lib/csv.ts` (`;` ayraç, BOM, `= + - @` ile başlayan hücrelerde formül kaçışı), `lib/export-route.ts` etkinlik bazlı rota sarmalayıcısı; yetki kontrolü sorgu katmanında.
- **Yetki matrisi eklemesi**

| İşlem | Yönetici | Organizatör | Eğitmen/Yardımcı | Katılımcı |
| --- | --- | --- | --- | --- |
| Eğitim oluştur/düzenle/iptal | ✓ | ✓ (kendi etkinliği) | — | — |
| Materyal ekle/gizle, soru yanıtla, tamamlandı işaretle | ✓ | ✓ | atandığı eğitim | — |
| Yoklama oturumu, QR, elle yoklama/düzeltme | ✓ | ✓ | atandığı eğitim | — |
| QR ile yoklama verme, soru, değerlendirme | — | — | — | kendi etkinliği |
| Devam raporu, uyarı gönderme | ✓ | ✓ | — | kendi oranı |
| Ücret tarifesi, süre onayı, ödeme durumu | ✓ | ✓ | — | — |
| Süre bildirimi, hakediş görüntüleme | — | — | yalnızca kendisi | — |

## Yaratıcı girdiler ve takımlar — 22 Aralık 2026

- `modules/creative` (alan tanımları, katılımcı girdileri, `creativeInputsOpen`), `modules/teams` (`generate.ts` saf algoritma, `access.ts` takım erişimi, servis ve sorgular). Ortak `modules/events/lock.ts` etkinlik satırını kilitler.
- **Takım oluşturma**: `generateTeams(adaylar, kurallar, tohum)`; adaylar kimliğe göre sıralanıp mulberry32 ile karıştırılır, böylece aynı tohum aynı sonucu verir ve ön izleme denetlenebilir. Kurallar hardcode değildir (`EventSettings`).
- **Görünürlük**: yaratıcı girdiler takımlar yayınlanana kadar yalnızca sahibine ve organizatöre açıktır; yayından sonra takım sayfası yalnızca aktif üyeler, organizatör ve etkinlik eğitmenlerine açıktır. Ayrılan üyenin `leftAt` değeri dolduğu anda erişimi biter.
- **Bütünlük**: `team_members_active_event_user_key` kısmi unique index'i bir katılımcının aynı etkinlikte iki aktif takımda olmasını veritabanı düzeyinde engeller; kesinleştirme ve üye değişiklikleri etkinlik kilidi altında çalışır.

| İşlem | Yönetici/Organizatör | Eğitmen | Katılımcı |
| --- | --- | --- | --- |
| Girdi alanları, takım kuralları, oluşturma/kesinleştirme/yayın, üye değişikliği | ✓ | — | — |
| Kendi yaratıcı girdisini girme | — | — | son tarihe kadar |
| Takım sayfası | ✓ | salt okuma (yayından sonra) | yalnızca kendi aktif takımı (yayından sonra) |
| Takım profili düzenleme | ✓ | — | aktif üye |

## Yarışma ve takım çalışma alanı — 22 Aralık 2026

- `modules/competition` (`rules.ts`: `isThemeRevealed`, `themeRevealTime`; servis: ayarlar, süre uzatma, `notifyRevealedThemes`), `modules/workspace` (görev, Devlog, destek).
- **Tema sızıntısı önlemi**: tema metni yalnızca sunucu sorgu katmanında, açıklanma kontrolünden sonra yanıt nesnesine eklenir; istemci bileşenlerine açıklanmamış tema hiç geçmez. Genel sayfa ve panel aynı kuralı kullanır.
- **Zamanlanmış iş**: tema açıklama bildirimi işçi döngüsünde; tekil koşullu güncelleme + `dedupeKey` ile idempotent.
- **Destek erişimi**: takım üyeleri ve organizatör tüm takım taleplerini; eğitmenler yalnızca kendilerine atanan veya atanmamış talepleri görür/yanıtlar.

| İşlem | Organizatör | Eğitmen | Takım üyesi |
| --- | --- | --- | --- |
| Tema, kurallar, süre uzatma | ✓ | — | — |
| Temayı açıklanmadan görme | ✓ | — | — |
| Görev, Devlog yazma | ✓ | salt okuma | ✓ (kendi takımı) |
| Devlog gizleme | ✓ | — | — |
| Destek talebi açma / kapatma | kapatma | — | ✓ |
| Destek yanıtlama | ✓ | atanmış veya atanmamış talepler | ✓ |

## Oyun teslimi ve izole HTML5 oynatma — 22 Aralık 2026

- `modules/games`: `build.ts` (saf ZIP doğrulama, testli), `rules.ts` (teslim penceresi, yayın geçişleri), `play-token.ts` (HMAC imzalı süreli oynatma yolu), `access.ts`, `service.ts`, `queries.ts`, `actions.ts`.
- **Yükleme rotası**: `POST /api/teams/[id]/game/versions` (server action gövde sınırı 11 MB'ta kalır). Origin başlığı APP_URL olmalı, oturum çerezi SameSite=Lax; `Content-Length` gövde okunmadan önce denetlenir. Dosyalar önce diske yazılır, kayıt transaction'ı başarısız olursa klasör silinir.
- **Harici bağlantıyla teslim**: Jam oyunlarının çoğu Unity/Godot ile yapılıp itch.io'da yayınlanır. `GameVersion` ya derleme (`entryPath`, `checksum`) ya da `externalUrl` taşır (CHECK `game_versions_one_source`). Nihai teslim, yayın onayı, jüri ve arşiv akışı ikisinde aynıdır; bağlantılı sürümde `playUrl` null olur ve kapak ile harici sayfa düğmesi gösterilir. Harici sayfanın içeriği teslimden sonra değişebilir; sistem bunu denetlemez.
- **Oyun sayfası düzeni** (`/games/[id]`): bütün oyunlarda aynıdır (`GameLaunch`): küçük kapak ve yanında oyunu yeni sekmede açan düğme. Sitede oynanan oyun sayfaya gömülmez; yalıtımı yanıtın CSP `sandbox` başlığı sağlar. Gömülü çerçeve (`GameFrame`) yalnızca takım önizlemesinde ve jüri ekranında kullanılır.
- **Depolama**: `STORAGE_DIR/games/<sürüm>/` (0700/0600), `STORAGE_DIR/images/<uuid>.webp`. Sürümler değişmez, silinmez.
- **Oyun origin'i**: `GAMES_ORIGIN` (üretimde zorunlu, APP_URL'den farklı host, https). Aynı Next.js uygulaması `/play/*` isteklerini yalnızca bu host'tan kabul eder. Ters vekilde oyun alan adına yalnızca `/play/` yolunu yönlendirin, diğer yolları 404 yapın; ana alan adındaki çerezler host'a özeldir (Domain belirtilmez), oyun alan adına gitmez. Ana CSP `frame-src 'self' https:` ile oyun çerçevesine ve YouTube/Vimeo gömmelerine izin verir.
- **Savunma katmanları**: (1) ayrı origin, (2) iframe `sandbox`, (3) yanıt CSP `sandbox` (doğrudan açılışta da), (4) `frame-ancestors` yalnızca APP_URL, (5) `nosniff` ve izinli içerik türleri, (6) imzalı süreli yol; uygulama sunucusunda yüklenen hiçbir dosya çalıştırılmaz.

| İşlem | Organizatör | Eğitmen | Takım üyesi | Ziyaretçi |
| --- | --- | --- | --- | --- |
| Oyun bilgisi, sürüm, görsel, nihai teslim | — | — | ✓ (pencere açıkken) | — |
| Teslimi ve önizlemeyi görme | ✓ | ✓ (kendi etkinliği) | ✓ | — |
| Nihai sürümü gerekçeyle değiştirme | ✓ (jüri başlamadan) | — | — | — |
| Yayın onayı / gizleme | ✓ | — | — | — |
| Yayınlanmış oyunu oynama | ✓ | ✓ | ✓ | ✓ |

## Jüri, ödüller ve halk oylaması — 22 Aralık 2026

- `modules/jury`: `rules.ts` (puan hesabı, pencereler, puan doğrulama; saf ve testli), `service.ts`, `queries.ts`, `actions.ts`.
- Değerlendirme, oluşturulduğu andaki nihai sürüme bağlanır; nihai sürüm jüri başladıktan sonra değişemediği için tüm jüri aynı sürümü puanlar.
- Kilitler: onaylı değerlendirme → ölçüt ölçeği; sonuç yayını → ölçüt, atama, ödül, değerlendirme. Geri alma yalnızca organizatör ve gerekçeyle (AuditLog).
- Gizlilik: jüri yalnızca kendi atamasını görür (başka atama "bulunamadı"); puan, yorum ve sıralama yalnızca organizatör sayfasında; oy sayıları sonuçlar yayınlanana kadar genel sitede gösterilmez.

| İşlem | Organizatör | Jüri | Takım üyesi | Giriş yapmış kullanıcı |
| --- | --- | --- | --- | --- |
| Ölçüt, atama, ödül, sonuç yayını | ✓ | — | — | — |
| Değerlendirme yazma / onaylama | — | ✓ (kendi ataması, pencere içinde) | — | — |
| Onaylı değerlendirmeyi yeniden açma | ✓ (gerekçeli) | — | — | — |
| Puan ve yorumları görme | ✓ | kendi değerlendirmesi | — | — |
| Halk oyu | ✓ | ✓ | başka takımın oyununa | ✓ (doğrulanmış e-posta) |

## Duyurular, bildirimler ve zamanlanmış işler — 22 Aralık 2026

- `modules/announcements` (duyuru, hatırlatma, bildirim okundu, şablon servisleri) ve `modules/notifications` (`enqueueEmail` → kuyruk + uygulama içi kopya, `enqueueTemplatedEmail`, `createNotification`).
- Tek dağıtım yolu: tüm otomatik bildirimler `enqueueEmail`/`enqueueTemplatedEmail` üzerinden; böylece e-posta ve uygulama içi bildirim aynı dedupeKey ile tekildir. Kayıtlı olmayan alıcı (ör. başvuru sahibi) yalnızca e-posta alır.
- Zamanlanmış işler ayrı süreçte (`mail:worker`): davet süreleri, tema açıklama, zamanlanmış duyurular, hatırlatmalar, e-posta gönderimi. Tümü idempotent; birden fazla işçi güvenle çalışabilir. Vercel'de aynı işleri (`src/jobs/scheduled.ts`) `CRON_SECRET` ile korunan `/api/cron/due` ve `/api/cron/daily` çalıştırır; e-postalar `runAction` sonunda `after()` ile de gönderilir.
- Doğrudan yükleme (`src/modules/direct-uploads`): depo destekliyorsa 4 MB'tan büyük dosya için `/api/uploads` tek anahtara ve boyuta bağlı 15 dakikalık izin verir, tarayıcı dosyayı `incoming/` altına yazar. Form gönderilince dosya okunur, bekleyen kopya silinir ve aynı doğrulamalardan geçer.
- Hedef kitle ↔ rol eşlemesi `AUDIENCE_ROLES`; kullanıcının göreceği duyurular sunucuda etkinlik rolüne göre süzülür.

## Medya ve galeri — 22 Aralık 2026

- `modules/media`: `access.ts` (`getViewableItem` tek görünürlük kuralı: sayfa, dosya rotası ve etkileşimler aynı fonksiyonu kullanır), `service.ts`, `queries.ts`, `actions.ts`.
- Dosyalar `STORAGE_DIR/images/` altında, yeniden kodlanmış WebP; yanıtta `Content-Security-Policy: default-src 'none'; sandbox` ve `nosniff`. Genel içerik 5 dakika önbelleklenir, diğerleri `no-store`.
- İçerik silinmez: moderasyonla gizlenir. Beğeni ve etiket ilişki kayıtlarıdır, geri alınabilir.

| İşlem | Organizatör | Etkinlik üyesi | Giriş yapmış kullanıcı | Ziyaretçi |
| --- | --- | --- | --- | --- |
| Yükleme | ✓ (onaylı) | ✓ (onaya düşer) | — | — |
| Onaylı herkese açık içeriği görme | ✓ | ✓ | ✓ | ✓ |
| Üyelere özel içerik | ✓ | ✓ | — | — |
| Beğeni, yorum, bildirim | ✓ | ✓ | ✓ (görebildiği içerikte) | — |
| Etiketleme | ✓ | kendi yüklemesinde | — | — |
| Moderasyon, albüm, bildirim çözme | ✓ | — | — | — |

## Sertifikalar — 22 Aralık 2026

- `modules/certificates`: `schemas.ts` (şablon, yer tutucular, doğrulama girdisi), `pdf.ts` (sunucuda PDF; fontlar `assets/fonts`, SIL OFL), `service.ts` (hak sahipleri, verme, iptal), `queries.ts`, `actions.ts`.
- Belge içeriği verildiği anda dondurulur (ad, başlık, metin, imzacılar) ve SHA-256 özeti saklanır; PDF her istekte bu kayıttan üretilir, şablondan değil.
- Numara `certificate_number_seq` dizisinden gelir (çakışmasız); doğrulama kodu 100 bit rastgele. Genel doğrulama sayfası dizinlenmez (`robots: noindex`) ve e-posta gibi ek kişisel veri göstermez.

| İşlem | Organizatör | Belge sahibi | Ziyaretçi |
| --- | --- | --- | --- |
| Şablon, verme, iptal | ✓ | — | — |
| PDF indirme | ✓ | ✓ | — |
| Belgelerim | — | ✓ | — |
| Numara/kodla doğrulama | ✓ | ✓ | ✓ |

## Sponsor, bütçe ve kaynaklar — 22 Aralık 2026

- `modules/sponsors` (sponsor + bütçe) ve `modules/resources` (envanter, tahsis, çalışma alanı, ikram, organizasyon görevleri).
- Para Decimal ile saklanır ve toplanır; formdan gelen tutar `normalizeMoney` ile ondalık noktalı metne çevrilip doğrulanır (kayan nokta yok).
- Eğitmen hakedişleri bütçeye kopyalanmaz; özet `instructor_payments` tablosundan (iptaller hariç) ayrı satır olarak hesaplanır. İkram planı tahmindir; gerçekleşen harcama gider kaydıdır.
- Ekipman tahsisi `SELECT … FOR UPDATE` ile ekipman satırını kilitler; müsait adet = toplam − iade edilmemiş tahsisler.
- Sponsor logosu `/media/sponsors/[id]/[key]` rotasından yalnızca etkin, herkese açık sponsor ve yayındaki/arşivlenmiş etkinlik için verilir.

| İşlem | Sistem yöneticisi | Global organizatör | Etkinlik organizatörü | Takım üyesi | Ziyaretçi |
| --- | --- | --- | --- | --- | --- |
| Envanter yönetimi | ✓ | ✓ | — | — | — |
| Sponsor, bütçe, tahsis, ikram, görev | ✓ | kendi etkinliğinde | ✓ | — | — |
| Takımın çalışma alanı ve ekipmanı | ✓ | — | ✓ | ✓ | — |
| Herkese açık sponsor listesi (tutarsız) | ✓ | ✓ | ✓ | ✓ | ✓ |

## Etkinlik arşivi — 22 Aralık 2026

- `modules/events/archive.ts` → `archiveReadiness(eventId, tx?)`: engelleyici ve uyarı maddeleri. `changePublishStatus(…, "ARCHIVED")` etkinlik satırını `FOR UPDATE` ile kilitleyip kontrolü aynı transaction'da yapar; açık iş üreten işlemler aynı satırı kilitlediği için kontrol ile arşivleme arasına giremez.
- Arşiv salt okunurdur: servisler `lockEditableEvent` veya `requireNotArchived(access)` ile reddeder. İstisna: ekipman iadesi (fiziksel iade arşivden sonra olabilir).
- `getPublicEventArchive` yalnızca toplu sayılar ve takım adlarını döndürür; kişi adı/iletişim bilgisi içermez.

## Raporlar — 22 Aralık 2026

- `modules/reports`: `rules.ts` (saf gruplama/yüzde), `queries.ts` (`getEventReport`, `reportRows`, `getYearlyComparison`), `pdf.ts`. Ortak PDF yardımcıları `lib/pdf.ts`.
- Rapor yalnızca toplam döndürür; organizatör yetkisi `requireEventOrganizer` ile, yıllık karşılaştırma yönetilen etkinliklerle sınırlıdır. Para toplamları Decimal.
- Grafik bileşeni `components/reports/bar-list.tsx`: tek seri, `--link` tokenı, değer metni metin renginde, tablo semantiği (ayrı tablo görünümü gerekmez).

## Dosya yükleme, depolama ve veri saklama — 23 Aralık 2026

- **Depo sürücüsü**: `lib/storage-backend.ts` iki sürücü sunar (yerel disk, S3 uyumlu); `lib/storage.ts` anahtar biçimlerini ve içerik doğrulamasını bilir. Modüller yalnızca `lib/storage.ts` kullanır. Anahtarlar değişmedi, bu yüzden mevcut dosyalar taşınmadan çalışır.
- **Görsel yükleme** (`modules/uploads`): profil fotoğrafı ve etkinlik logosu/kapağı/maskotu WebP olarak yeniden kodlanır; mevcut URL alanına `/media/uploads/<uuid>.webp` yazılır (yeni tablo yok, eski https bağlantıları çalışmaya devam eder). Bu adres formla elle başka bir alana yazılamaz. Etkinlik kopyalanınca görsel paylaşılır; dosya, onu gösteren son kayıt da bırakınca silinir.
- **Eğitim materyali**: `TrainingMaterial` ya `url` ya da dosya alanlarını taşır (CHECK kısıtı). İçerik türü uzantıdan belirlenir ve sihirli baytla doğrulanır; dosya her zaman indirme olarak sunulur.
- **Excel**: `lib/xlsx.ts` `fflate` ile küçük bir .xlsx yazar; ek paket yok. `lib/export-route.ts` aynı tabloyu `?format=xlsx` veya CSV olarak verir.
- **Saklama süresi** (`modules/retention`): `DATA_RETENTION_MONTHS` tanımlıysa e-posta işçisi günde bir kez, süresi dolan etkinliklerin başvurularını anonimleştirir. "Kalıcı kayıt silinmez" kuralının tek istisnası budur; satır istatistik için kalır, transkript kaydı ve dosyası silinir, denetim kaydı yazılır. Tanımlı değilse hiçbir şey yapmaz.
- **Bakım komutları**: `admin:create` (yalnızca aktif yönetici yokken), `retention` ve `storage:cleanup` (ikisi de `--apply` olmadan yalnızca listeler).

## Ödev tamamlama kararları — 26 Aralık 2026

- **Yayın durumu ve aşama ayrımı**: "Yayında" yönetim terimidir (site görünürlüğü). Ziyaretçi etiketi `getPublicPhaseLabel` ile aşamadan üretilir. Takım, oyun ve galeri bölümleri `showsCompetitionContent` ile Game Jam aşamasından itibaren çizilir; organizatör içeriği önceden hazırlayabilir.
- **Ana sayfa bölümleri** ayrı tablo yerine `EventTheme.homeSections` dizisindedir; anahtarlar `config/home-sections.ts` ile doğrulanır. Sıra ve görünürlük temayla birlikte kopyalanır.
- **Zamanlanmış sonuç**: e-posta işçisi `publishDueResults` ile yayınlar; koşullar elle yayınla aynıdır.
- **Virüs taraması**: `lib/virus-scan.ts` clamd INSTREAM protokolünü kullanır, yapılandırılmışsa kapalı hata verir.
- **Medya kotası** etkinlik satırı kilitlenerek kontrol edilir; eş zamanlı yükleme aşamaz.
- **Örnek veri** iki dosyadadır: `prisma/seed.ts` ve arşiv içeriği `prisma/seed-archive.ts`. Sitede oynanan tek örnek oyun `prisma/demo-game`dir; diğer üç arşiv oyunu harici bağlantılı örnek kayıttır (`example.com`), kapakları (`prisma/demo-covers`) oyunun içeriğini gösteren, proje için çizilmiş piksel sahnelerdir; oyun sayfasında küçük gösterilir.
