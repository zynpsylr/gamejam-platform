# Oyun Geliştirme Kampı ve Game Jam Yönetim Platformu

Balıkesir Üniversitesi Oyun Geliştirme Kampı ve Game Jam etkinliklerinin başvurudan arşive kadar yönetildiği web uygulaması.

- Gereksinimler: [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md)
- Mimari ve kararlar: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Aşama planı: [`docs/DEVELOPMENT_PLAN.md`](docs/DEVELOPMENT_PLAN.md)

**Mevcut durum:** Aşama 1–3 tamamlandı — ana sayfa, etkinlik listesi/arşiv ve detay, başvuru formu ve takibi, aday değerlendirme, sıralama ve kabul; eğitim programı, materyal, soru-cevap, QR/elle yoklama, devam takibi, eğitmen hakedişleri, profil. Takım, yarışma, oyun teslimi, jüri ve tamamlayıcı modüller sırada. Ayrıntılar ve doğrulama sonuçları: `docs/DEVELOPMENT_PLAN.md`.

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

Tüm demo kullanıcıları sentetiktir ve `SEED_ADMIN_PASSWORD` ile giriş yapar.

| E-posta | Rol |
|---|---|
| `SEED_ADMIN_EMAIL` | Sistem yöneticisi |
| `organizator.ayse@kamp.test` | 2027 Kampı ve Kış Game Jam 2026 organizatörü |
| `organizator.mert@kamp.test` | Arşivlenmiş 2025 Kampı organizatörü |
| `egitmen.deniz@kamp.test` | Eğitmen (2027 Kampı, Kış Game Jam) |
| `juri.ece@kamp.test` | Jüri (Kış Game Jam) |
| `yardimci.can@kamp.test` | Yardımcı eğitmen (Kış Game Jam) |
| `katilimci1@kamp.test` … `katilimci4@kamp.test` | Katılımcı (Kış Game Jam; örnek yoklama kayıtlarıyla) |

Demo etkinlikleri: başvuruları açık (2027 Kampı), eğitim aşamasında (Kış Game Jam 2026; tamamlanmış ve yaklaşan birer eğitim, yoklama, onaylı ve onay bekleyen hakediş), tamamlanmış ve arşivlenmiş (2025 Kampı).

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
| `npm run db:migrate` | Şema değişikliği için yeni migration (`-- --name <ad>`) |
| `npm run db:deploy` | Migration'ları uygular (üretim) |
| `npm run db:seed` | Sentetik demo verisi (üretimde çalışmaz) |

## Klasör yapısı

```
prisma/              şema, migration'lar, seed
src/app/             (public) (auth) (panel) (admin) rotaları + api/auth
src/components/      ui (shadcn kalıbı), layout, shared, forms, tables
src/modules/<modül>/ schemas.ts · queries.ts · service.ts · actions.ts
src/lib/             db, auth, authorization, env, errors, mail, action
src/config/          roller ve etkinlik aşamaları (etiketler, sıralama)
src/utils/           tarih/saat (Europe/Istanbul), biçimlendirme
tests/               unit · integration · e2e
docs/                gereksinim, mimari, plan
```


## Başvuru formu ve e-posta işçisi

Başvuru: `/events/[slug]/apply`. Formu etkinlik yönetimindeki **Başvurular ve form ayarları** ekranından açın; yayın durumu, APPLICATION aşaması ve başvuru tarihleri ayrıca kontrol edilir. Öğrencilik transkript üzerinden manuel incelenir; OBS bağlantısı yoktur.

Mevcut geliştirme verisini değiştirmeden başlangıç akademik listesini ve eksik form ayarlarını eklemek için `npm run db:catalog`. Yeni başlangıç ayarlarında yayındaki APPLICATION etkinliklerini açmak için `npm run db:catalog -- --enable-open-events`; bu açık bayrak mevcut kapalı başvuru ayarını da açar, diğer ayarlar korunur. Tam demo seed yalnızca sentetik ortamlar içindir.

Aday değerlendirme: etkinliğin **Başvurular → Değerlendirme ve sıralama** ekranında kriterler, öncelik kuralları ve davet süresi ayarlanır; organizatörler başvuru detayında puan verir, sonuçlar sıralamaya göre toplu yayınlanır. `npm run mail:worker` süresi dolan katılım davetlerini de kapatır; üretimde sürekli çalışmalıdır.

Özel dosyalar için `STORAGE_DIR` kalıcı ve public dışında bir dizin olmalı; uygulama kullanıcısına yazma yetkisi verin. Testte ayrı `storage/test` kullanın. DB ile birlikte yedekleyin.

Web sunucusunun yanında ayrı terminalde `npm run mail:worker` çalıştırın. Kuyruğu bir kez işlemek için `node --conditions=react-server --import tsx src/jobs/email-worker.ts --once`. SMTP yoksa bağlantılar bu işçinin günlüğündedir ve e-posta gönderilmiş sayılmaz. Üretimde SMTP, HTTPS ve kalıcı worker süreç yönetimi gerekir. Gerçek teslimat ve saklama politikası canlıya geçmeden doğrulanmalıdır.
