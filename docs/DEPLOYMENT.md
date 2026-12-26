# Canlıya alma (dağıtım) rehberi

> **Durum:** Uygulama henüz hiçbir sunucuya dağıtılmadı. Bu belge, kurumun sunucusunda yapılacak adımları anlatır. Aşağıdaki harici kaynaklar hazırlanmadan canlıya geçilmemelidir.

## Gerekenler

| Bileşen | Öneri | Not |
| --- | --- | --- |
| Uygulama sunucusu | Linux, Node.js 22 LTS, en az 2 vCPU / 4 GB RAM | `next start` + e-posta işçisi aynı ya da ayrı sunucuda |
| Veritabanı | PostgreSQL 16, uygulamadan ayrı kullanıcı, günlük yedek | Bağlantı `DATABASE_URL`; `sslmode=require` önerilir |
| Kalıcı disk | `STORAGE_DIR` için yedeklenen disk (transkript, medya, oyun dosyaları) | Birden çok sunucuda ortak disk (NFS vb.) ya da S3 uyumlu depo gerekir (aşağıda) |
| SMTP | Üniversite SMTP hesabı veya kurumsal e-posta servisi | Üretimde zorunlu; yoksa uygulama açılmaz |
| Alan adları ve TLS | Ana site (ör. `gamejam.balikesir.edu.tr`) ve **ayrı** oyun alan adı (ör. `oyna-gamejam.balikesir.edu.tr`) | HTML5 oyunlar ayrı origin'de sunulur; üretimde `GAMES_ORIGIN` zorunlu ve `APP_URL`'den farklı olmalı |
| Ters vekil | Nginx veya Caddy | HTTPS sonlandırma, `X-Forwarded-*` başlıkları, yükleme boyutu sınırı |

## Ortam değişkenleri (üretim)

`.env` sunucuda oluşturulur, Git'e konmaz, yalnızca uygulama kullanıcısı okuyabilir (`chmod 600`).

```bash
APP_ENV=production
NODE_ENV=production
APP_URL=https://gamejam.example.edu.tr
GAMES_ORIGIN=https://oyna-gamejam.example.edu.tr
DATABASE_URL=postgresql://gamejam_app:<parola>@db-host:5432/gamejam?sslmode=require
STORAGE_DIR=/srv/gamejam/storage
BETTER_AUTH_SECRET=<openssl rand -base64 32 çıktısı>
SMTP_HOST=... SMTP_PORT=587 SMTP_SECURE=false SMTP_USER=... SMTP_PASSWORD=... MAIL_FROM="Game Jam <gamejam@example.edu.tr>"
```

`src/lib/env.ts` üretimde şunları reddeder: http adres, eksik veya `APP_URL` ile aynı `GAMES_ORIGIN`, eksik SMTP, örnek/zayıf `BETTER_AUTH_SECRET`. `SEED_ADMIN_*` üretimde tanımlanmaz; demo seed üretimde yalnızca açık izinle çalışır (aşağıda "Demo sunucusu").

## Kurulum adımları

```bash
git clone https://github.com/zynpsylr/gamejam-platform.git /srv/gamejam/app
cd /srv/gamejam/app
npm ci
npm run db:deploy          # yalnızca migration uygular; veri silmez
npm run db:catalog         # fakülte/bölüm listesi ve eksik form ayarları (mevcut veriyi değiştirmez; üretimde de çalışır)
npm run build
```

İlk sistem yöneticisi (üretimde demo seed kullanılmaz):

```bash
npm run admin:create -- --email ad.soyad@example.edu.tr --name "Ad Soyad"
```

Komut e-posta göndermez; tek kullanımlık şifre belirleme bağlantısını terminale yazar. Bağlantıyı yalnızca o kişi açmalıdır. Aktif bir sistem yöneticisi varsa komut çalışmayı reddeder. Diğer hesaplar **Kullanıcılar** ekranından açılır ve kişiler aktivasyon e-postasıyla kendi şifresini belirler.

## Demo sunucusu (proje teslimi)

Teslimde demo rol hesapları ve üç örnek etkinlik istendiği için, **gerçek başvuru alınmayan** sunucuda demo verisi yüklenebilir. Adımlar: `.env` dosyasına geçici olarak ekleyin, komutu bir kez çalıştırın, sonra bu dört satırı silin.

```bash
ALLOW_DEMO_SEED=true
SEED_ADMIN_EMAIL=...        # sizin yönetici hesabınız
SEED_ADMIN_PASSWORD=...     # yalnızca sizde kalır
SEED_DEMO_PASSWORD=...      # rol hesapları (organizatör, eğitmen, jüri, katılımcı); teslimde paylaşılır, yönetici şifresinden farklı olmalı

npm run db:seed
```

Bu sunucuda `npm run admin:create` gerekmez. Komut uygulamayla aynı sistem kullanıcısıyla çalıştırılmalıdır (dosyalar `STORAGE_DIR` altına yazılır; S3 deposuyla çalışmaz). `@kamp.test` adresleri gerçek değildir: onlara giden e-postalar ulaşmaz ve kuyrukta "başarısız" görünür. Gerçek etkinliğe geçerken boş bir veritabanıyla başlayın.

## Vercel hakkında

Uygulama bu haliyle Vercel'e uygun değildir (26 Aralık 2026'da kontrol edildi):

| Gereksinim | Vercel'de durum |
| --- | --- |
| Oyun ZIP yükleme (80 MB) | İstek gövdesi 4,5 MB; Pro planda beta olarak 20 MB. Tarayıcıdan doğrudan S3'e yükleme yazmak gerekir. |
| Transkript (10 MB) | Ücretsiz planda aynı sınıra takılır. |
| Sürekli çalışan e-posta ve zamanlama işçisi | Sürekli süreç yok; cron'a çevirmek gerekir. Ücretsiz planda cron günde bir kez, Pro'da dakikada bir. |
| Kalıcı disk | Yok; `STORAGE_DRIVER=s3` gerekir (demo verisi S3'e yazılmaz). |
| PostgreSQL, ClamAV | Ayrı sağlayıcı gerekir. |

Tek bir Linux sunucusu bunların hepsini değişiklik yapmadan karşılar.

## S3 uyumlu depolama (isteğe bağlı)

Varsayılan yerel disktir. AWS S3, MinIO, Cloudflare R2 gibi bir depo için:

```bash
STORAGE_DRIVER=s3
S3_BUCKET=gamejam
S3_REGION=eu-central-1
S3_ENDPOINT=https://...        # AWS dışındaki sağlayıcılarda
S3_FORCE_PATH_STYLE=true       # MinIO'da genellikle gerekir
S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=...
```

Kova **özel** olmalıdır; dosyalar yalnızca uygulamanın yetki kontrollü adreslerinden sunulur. Anahtara o kovada listeleme, okuma, yazma ve silme izni yeterlidir. Yerel diskten geçerken `STORAGE_DIR` içeriği aynı klasör yapısıyla kovaya kopyalanmalıdır (ör. `aws s3 sync`); bunu yapan bir uygulama komutu yoktur. Gerçek bir sağlayıcıyla henüz denenmedi: geçişten sonra bir transkript, görsel ve oyun yükleyip açarak kontrol edin.

## Kişisel veri saklama süresi

`DATA_RETENTION_MONTHS` boşsa hiçbir veri otomatik silinmez. Kurum süreyi belirleyince (6–240 ay):

```bash
npm run retention              # önce deneme: neyin silineceğini sayar, değiştirmez
npm run retention -- --apply   # hemen uygular
```

Değişken tanımlıyken e-posta işçisi aynı işi günde bir kez **kendiliğinden ve geri alınamaz biçimde** yapar. Bitişinden bu kadar ay geçmiş etkinliklerin başvurularındaki ad, e-posta, öğrenci no, telefon, not ortalaması, serbest metinler ve transkriptler silinir; istatistik için fakülte, sınıf, kategori ve sonuç kalır.

`npm run storage:cleanup` veritabanında kaydı olmayan, 24 saatten eski dosyaları listeler; `-- --apply` ile siler.

## Süreçler (systemd örneği)

`/etc/systemd/system/gamejam-web.service`

```ini
[Service]
User=gamejam
WorkingDirectory=/srv/gamejam/app
EnvironmentFile=/srv/gamejam/app/.env
ExecStart=/usr/bin/npm start -- -p 3000
Restart=always
```

`/etc/systemd/system/gamejam-worker.service`: aynı dosya, `ExecStart=/usr/bin/npm run mail:worker`.

E-posta işçisi sürekli çalışmalıdır. Zamanlanmış tüm işler buradadır ve sayfa ziyaretine bağlı değildir: e-posta kuyruğu (5 deneme, artan bekleme), süresi dolan katılım davetleri, zamanlanmış duyurular, eğitim hatırlatmaları, yarışma teması açıklama bildirimi ve tanımlıysa kişisel veri saklama süresi. Ayrı bir cron gerekmez. Birden çok işçi çalışsa da aynı e-posta iki kez gönderilmez (satır kilidi ve tekilleştirme anahtarı).

## Ters vekil (Nginx örneği)

```nginx
server {
  server_name gamejam.example.edu.tr;
  listen 443 ssl http2;
  # ssl_certificate ... (kurumsal sertifika veya Let's Encrypt)
  client_max_body_size 90m;           # oyun ZIP sınırı 80 MB + pay
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
  }
}
server {
  server_name oyna-gamejam.example.edu.tr;  # GAMES_ORIGIN
  listen 443 ssl http2;
  location /play/ { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; proxy_set_header X-Forwarded-Proto https; }
  location / { return 404; }
}
server { listen 80; return 301 https://$host$request_uri; }
```

Oyun alan adına yalnızca `/play/` yönlendirilir. Uygulama bu istekleri de yalnızca `GAMES_ORIGIN` host'unda, imzalı ve süreli bağlantıyla sunar. Alan adları farklı olduğu için ana sitenin oturum çerezi oyun alan adına gönderilmez.

## Canlıya geçiş kontrol listesi

- [ ] `npm run db:deploy` hatasız; `prisma migrate status` güncel
- [ ] `https://.../login` açılıyor; HTTP→HTTPS yönlendirmesi var
- [ ] Yönetici hesabı oluşturuldu, aktivasyon e-postası **gerçekten** ulaştı
- [ ] `systemctl status gamejam-worker` çalışıyor; `/admin/email-templates` → Gönderim kuyruğunda başarısız kayıt yok
- [ ] Bir test oyunu yüklendi; oyun `GAMES_ORIGIN` alan adında açılıyor
- [ ] Yedekleme betiği kuruldu ve bir geri yükleme denendi (BACKUP.md)
- [ ] `.env` izinleri 600; sunucuda `SEED_*` ve `ALLOW_DEMO_SEED` yok
