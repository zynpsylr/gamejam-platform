# Canlıya alma (dağıtım) rehberi

> **Durum:** Uygulama henüz hiçbir sunucuya dağıtılmadı. Bu belge, kurumun sunucusunda yapılacak adımları anlatır. Aşağıdaki harici kaynaklar hazırlanmadan canlıya geçilmemelidir.

## Gerekenler

| Bileşen | Öneri | Not |
| --- | --- | --- |
| Uygulama sunucusu | Linux, Node.js 22 LTS, en az 2 vCPU / 4 GB RAM | `next start` + e-posta işçisi aynı ya da ayrı sunucuda |
| Veritabanı | PostgreSQL 16, uygulamadan ayrı kullanıcı, günlük yedek | Bağlantı `DATABASE_URL`; `sslmode=require` önerilir |
| Kalıcı disk | `STORAGE_DIR` için yedeklenen disk (transkript, medya, oyun dosyaları) | Birden çok sunucuda ortak disk (NFS vb.) gerekir; S3 adaptörü henüz yok (LIMITATIONS.md) |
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

`src/lib/env.ts` üretimde şunları reddeder: http adres, eksik veya `APP_URL` ile aynı `GAMES_ORIGIN`, eksik SMTP, örnek/zayıf `BETTER_AUTH_SECRET`. `SEED_ADMIN_*` üretimde tanımlanmaz; demo seed üretimde çalışmaz.

## Kurulum adımları

```bash
git clone https://github.com/zynpsylr/gamejam-platform.git /srv/gamejam/app
cd /srv/gamejam/app
npm ci
npm run db:deploy          # yalnızca migration uygular; veri silmez
npm run db:catalog         # fakülte/bölüm listesi ve eksik form ayarları (mevcut veriyi değiştirmez)
npm run build
```

İlk sistem yöneticisi: üretimde demo seed kullanılmaz. Geçici olarak ayrı bir yönetim betiği ya da veritabanı yöneticisinin kontrolünde tek seferlik bir kayıt gerekir; ardından yönetici **Kullanıcılar** ekranından diğer hesapları oluşturur ve kişiler aktivasyon e-postasıyla kendi şifresini belirler. (Bu adım için ayrı bir komut henüz yok, bkz. LIMITATIONS.md.)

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

E-posta işçisi sürekli çalışmalıdır. Zamanlanmış tüm işler buradadır ve sayfa ziyaretine bağlı değildir: e-posta kuyruğu (5 deneme, artan bekleme), süresi dolan katılım davetleri, zamanlanmış duyurular, eğitim hatırlatmaları, yarışma teması açıklama bildirimi. Ayrı bir cron gerekmez. Birden çok işçi çalışsa da aynı e-posta iki kez gönderilmez (satır kilidi ve tekilleştirme anahtarı).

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
- [ ] `.env` izinleri 600; sunucuda `SEED_ADMIN_*` yok
