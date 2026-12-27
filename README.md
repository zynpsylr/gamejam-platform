# Oyun Geliştirme Kampı ve Game Jam Yönetim Platformu

Balıkesir Üniversitesi Oyun Geliştirme Kampı ve Game Jam etkinliklerinin başvurudan arşive kadar yönetildiği web uygulaması.

**Durum (26 Aralık 2026):** dönem projesi metnindeki 27 bölüm karşılandı; 247 birim/entegrasyon ve 56 uçtan uca test geçiyor. Uygulama henüz canlıya alınmadı. SMTP, sunucu ve ayrı oyun alan adı kurum tarafında hazırlanmalıdır.

| Belge | İçerik |
| --- | --- |
| [Gereksinimler](docs/REQUIREMENTS.md) | Tek doğruluk kaynağı |
| [Gereksinim karşılama raporu](docs/REQUIREMENTS_TRACE.md) | Her gereksinim → sayfa, modül, test; tamamlanan/kısmi/eksik |
| [Mimari](docs/ARCHITECTURE.md) | Katmanlar, teknoloji gerekçeleri, modül kararları |
| [Veri modeli](docs/DATA_MODEL.md) | ER diyagramları (Mermaid) |
| [Yetki matrisi](docs/AUTHORIZATION.md) | Rol × işlem |
| [Sunucu arayüzü](docs/API.md) | Server action'lar ve route handler'lar |
| [Yapılandırma](docs/CONFIGURATION.md) | Panelden yönetilen değerler, ortam değişkenleri |
| [Tehdit modeli](docs/THREAT_MODEL.md) · [Güvenlik raporu](docs/SECURITY_REPORT.md) | Güvenlik incelemesi |
| [Test raporu](docs/TEST_REPORT.md) | Gerçek test sonuçları, 24 kabul senaryosu |
| [Performans raporu](docs/PERFORMANCE_REPORT.md) | Yük ölçümü ve eşzamanlılık testleri |
| [Sürüm notları](CHANGELOG.md) | Sürümler ve değişiklikler |
| [Canlıya alma](docs/DEPLOYMENT.md) · [Yedekleme](docs/BACKUP.md) | Sunucu kurulumu, yedek ve geri yükleme |
| [Sınırlamalar](docs/LIMITATIONS.md) | Kısmi özellikler ve dış yapılandırma bekleyenler |
| [Tasarım sistemi](docs/DESIGN_SYSTEM.md) · [Geliştirme planı](docs/DEVELOPMENT_PLAN.md) | Arayüz kuralları, aşama geçmişi |

## Teknolojiler

Next.js 16 (App Router) · React 19 · TypeScript 5.9 · PostgreSQL 16 · Prisma 7 · Better Auth · Tailwind CSS 4 · shadcn/ui (Radix) · React Hook Form · Zod · Nodemailer · Vitest · Playwright

## Gereksinimler

| Araç | Sürüm | Kontrol |
|---|---|---|
| Node.js | 22 veya üzeri | `node -v` |
| npm | 10 veya üzeri | `npm -v` |
| PostgreSQL | 15 veya üzeri (16 önerilir) | `psql --version` |
| Git | herhangi güncel | `git --version` |

Docker zorunlu değildir. PostgreSQL'i doğrudan kurabilir veya isteğe bağlı olarak Docker ile çalıştırabilirsiniz.

### PostgreSQL kurulumu

- **Windows:** https://www.postgresql.org/download/windows/ adresindeki kurulum sihirbazı (pgAdmin dahil).
- **macOS:** `brew install postgresql@16 && brew services start postgresql@16`
- **Ubuntu/Debian:** `sudo apt install postgresql && sudo service postgresql start`
- **Docker (isteğe bağlı):**
  ```bash
  docker run -d --name gamejam-postgres -e POSTGRES_USER=gamejam -e POSTGRES_PASSWORD=gamejam_dev -p 5432:5432 postgres:16
  ```

Veritabanı kullanıcısı ve veritabanlarını oluşturun (geliştirme ve test ayrı):

```bash
psql -U postgres -c "CREATE USER gamejam WITH PASSWORD 'gamejam_dev' CREATEDB;"
psql -U postgres -c "CREATE DATABASE gamejam_dev OWNER gamejam;"
psql -U postgres -c "CREATE DATABASE gamejam_test OWNER gamejam;"
```

## Kurulum

```bash
git clone https://github.com/zynpsylr/gamejam-platform.git
cd gamejam-platform
npm install                 # Prisma Client otomatik üretilir

cp .env.example .env        # değerleri düzenleyin (aşağıya bakın)
npm run db:migrate          # migration'ları geliştirme veritabanına uygular
npm run db:seed             # sentetik demo verisi
npm run dev                 # http://localhost:3000
```

### Ortam değişkenleri (`.env`)

| Değişken | Açıklama |
|---|---|
| `APP_ENV` | `development`, `test` veya `production`. `production` iken SMTP ve `https` adres zorunludur. |
| `DATABASE_URL` | PostgreSQL bağlantısı, ör. `postgresql://gamejam:gamejam_dev@localhost:5432/gamejam_dev` |
| `APP_URL` | Uygulamanın dış adresi, ör. `http://localhost:3000` |
| `BETTER_AUTH_SECRET` | En az 32 karakterlik rastgele değer: `openssl rand -base64 32` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | E-posta. Geliştirmede `SMTP_HOST` boşsa e-posta **gönderilmez**; içerik (aktivasyon/sıfırlama bağlantısı) sunucu konsoluna yazılır. |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | `npm run db:seed` ile oluşturulacak ilk sistem yöneticisi. |

`.env` dosyaları Git'e gönderilmez. Testler için `.env.test` dosyası oluşturun (`.env` ile aynı, `DATABASE_URL` → `gamejam_test`, `APP_ENV="test"`, `APP_URL="http://localhost:3100"`). Playwright tarayıcısı indirilemiyorsa sistemdeki Chrome yolunu `PLAYWRIGHT_CHROME_PATH` ile verin.

### Demo hesapları (seed)

Her rol için bir hesap vardır; hepsi sentetiktir ve `SEED_ADMIN_PASSWORD` ile giriş yapar. Takım arkadaşları ve diğer jüri üyeleri yalnızca içerikte görünür, giriş yapamaz.

| E-posta | Rol |
|---|---|
| `SEED_ADMIN_EMAIL` | Sistem yöneticisi (site sahibi) |
| `yonetici.demo@kamp.test` | Demo yöneticisi: şifresi yoktur, yalnızca "Demo hesaplar" kutusuyla girilir ve yalnızca örnek hesapları yönetir |
| `organizator.ayse@kamp.test` | 2027 Kampı ve Kış Game Jam 2026 organizatörü |
| `egitmen.deniz@kamp.test` | Eğitmen (2027 Kampı, Kış Game Jam) |
| `juri.ece@kamp.test` | Jüri (2025 Kampı sonuçları ve Kış Game Jam) |
| `yardimci.can@kamp.test` | Yardımcı eğitmen (Kış Game Jam) |
| `katilimci1@kamp.test` | Katılımcı (Kış Game Jam'de takımda; 2025 Kampı'ndan sertifikalı) |

`DEMO_LOGIN="true"` yazılırsa giriş ekranında bu rollere tek tıkla, şifresiz giriş kutusu çıkar (varsayılan kapalı; docs/DEPLOYMENT.md → Demo sunucusu).

Ziyaretçi ve başvuru sahibi için hesap gerekmez. Başvuru sahibi olarak denemek için seed sonunda yazılan kişisel takip bağlantısını açın.

Daha önce seed edilmiş bir veritabanında `npm run db:seed` fazla hesapların girişini kapatır. Katılımcının sertifikalarının da gelmesi için veritabanını sıfırdan kurun: `npx prisma migrate reset` (**geliştirme veritabanındaki her şeyi siler**), ardından `npm run db:seed`.

Demo etkinlikleri:

- **Oyun Geliştirme Kampı 2027:** başvurular açık. Başvuru formunu `@baun.edu.tr` biçiminde bir adresle deneyebilirsiniz; SMTP tanımlı değilse takip bağlantısı e-posta işçisinin (`npm run mail:worker`) günlüğüne yazılır. Demo transkriptli altı sentetik başvuru vardır; ikisi önceki etkinlikte kabul edilmemiş adaydır.
- **Kış Game Jam 2026:** eğitim aşamasında. Eğitimler, QR ve elle yoklama, onaylı ve bekleyen hakediş, iki takım (her biri 2 programcı + 1 tasarımcı), yaratıcı girdiler, takım görevleri ve Devlog, sponsorlar, bütçe, ekipman, ikram, organizasyon görevleri, onay bekleyen bir fotoğraf ve 18 sentetik başvuruyla raporlar.
- **Oyun Geliştirme Kampı 2025:** arşivlenmiş. Dört takım, dört oyun (biri sitede yalıtılmış çerçevede oynanan HTML5 örneği, üçü Unity/Godot ile yapılmış gibi harici sayfaya bağlanan örnek kayıt; bağlantılar bilerek `example.com` adresidir), üç jürinin puanları, ödüller, halk oyu, eğitim programı, sponsorlar, galeri, sertifikalar (biri iptal edilmiş) ve önceki yıl başvuruları.

Belge doğrulamayı denemek için `/verify` sayfasına katılımcı hesabıyla girip **Belgelerim**'deki numarayı yazın.

QR yoklama: eğitmen `/trainings/<id>/attendance` sayfasında QR üretir; katılımcı telefonla okutup açılan sayfada giriş yaparak “Yoklamaya katıl” butonuna basar. QR bağlantısı `APP_URL` ile üretilir; telefondan erişim için `APP_URL` sunucunun erişilebilir adresi olmalıdır.

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` / `npm start` | Üretim derlemesi / sunucusu |
| `npm run typecheck` | Rota tiplerini üretir ve `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest birim + entegrasyon testleri (gerçek `gamejam_test` veritabanı; migration'lar otomatik uygulanır) |
| `npm run test:e2e` | Playwright uçtan uca testleri (önce `npm run build`; test veritabanını boşaltıp seed eder) |
| `npm run test:perf` | Yük ölçümü (önce `npm run build`; test veritabanını boşaltır) |
| `npm run db:migrate` | Şema değişikliği için yeni migration (`-- --name <ad>`) |
| `npm run db:deploy` | Migration'ları uygular (üretim) |
| `npm run db:seed` | Sentetik demo verisi (üretimde yalnızca `ALLOW_DEMO_SEED=true` ile; bkz. docs/DEPLOYMENT.md) |

## Klasör yapısı

```
prisma/              şema, migration'lar, seed
src/app/             (public) (auth) (panel) (admin) rotaları + api/auth
src/components/      ui (shadcn kalıbı), layout, shared, forms, tables
src/modules/<modül>/ schemas.ts · queries.ts · service.ts · actions.ts
src/lib/             db, auth, authorization, env, errors, mail, action
src/config/          roller ve etkinlik aşamaları (etiketler, sıralama)
src/utils/           tarih/saat (Europe/Istanbul), biçimlendirme
tests/               unit · integration · e2e · performance
docs/                gereksinim, mimari, veri modeli, yetki, test, dağıtım belgeleri
```


## Başvuru formu ve e-posta işçisi

Başvuru: `/events/[slug]/apply`. Formu etkinlik yönetimindeki **Başvurular ve form ayarları** ekranından açın; yayın durumu, APPLICATION aşaması ve başvuru tarihleri ayrıca kontrol edilir. Öğrencilik transkript üzerinden manuel incelenir; OBS bağlantısı yoktur.

Mevcut geliştirme verisini değiştirmeden başlangıç akademik listesini ve eksik form ayarlarını eklemek için `npm run db:catalog`. Yeni başlangıç ayarlarında yayındaki APPLICATION etkinliklerini açmak için `npm run db:catalog -- --enable-open-events` (üretimde kapalı); bu açık bayrak mevcut kapalı başvuru ayarını da açar, diğer ayarlar korunur. Tam demo seed yalnızca sentetik ortamlar içindir.

Aday değerlendirme: etkinliğin **Başvurular → Değerlendirme ve sıralama** ekranında kriterler, öncelik kuralları ve davet süresi ayarlanır; organizatörler başvuru detayında puan verir, sonuçlar sıralamaya göre toplu yayınlanır. `npm run mail:worker` süresi dolan katılım davetlerini de kapatır; üretimde sürekli çalışmalıdır.

Özel dosyalar için `STORAGE_DIR` kalıcı ve public dışında bir dizin olmalı; uygulama kullanıcısına yazma yetkisi verin. Testte ayrı `storage/test` kullanın. DB ile birlikte yedekleyin. S3 uyumlu depo için `STORAGE_DRIVER=s3` (docs/DEPLOYMENT.md).

Bakım komutları: `npm run admin:create` (ilk yönetici), `npm run retention` (saklama süresi dolan kişisel veriler), `npm run storage:cleanup` (sahipsiz dosyalar). Son ikisi `-- --apply` verilmeden yalnızca listeler.

Web sunucusunun yanında ayrı terminalde `npm run mail:worker` çalıştırın. Kuyruğu bir kez işlemek için `node --conditions=react-server --import tsx src/jobs/email-worker.ts --once`. SMTP yoksa bağlantılar bu işçinin günlüğündedir ve e-posta gönderilmiş sayılmaz. Üretimde SMTP, HTTPS ve kalıcı worker süreç yönetimi gerekir. Gerçek teslimat ve saklama politikası canlıya geçmeden doğrulanmalıdır.
