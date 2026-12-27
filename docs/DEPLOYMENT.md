# Canlıya alma (dağıtım) rehberi

> **Durum:** Uygulama henüz hiçbir sunucuya dağıtılmadı. İki yol vardır: kendi sunucunuz (aşağıdaki adımlar) veya [Vercel](#vercele-kurulum). Aşağıdaki harici kaynaklar hazırlanmadan canlıya geçilmemelidir.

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
SMTP_HOST=... SMTP_PORT=587 SMTP_SECURE=false SMTP_USER=... SMTP_PASSWORD=... MAIL_FROM="Balıkesir Game Jam <gamejam@example.edu.tr>"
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
SEED_DEMO_PASSWORD=...      # rol hesaplarının şifresi; yönetici şifresinden farklı olmalı. DEMO_LOGIN açıkken paylaşmanız gerekmez

npm run db:seed
```

### Şifresiz deneme: "Demo hesaplar" kutusu

`DEMO_LOGIN=true` iken giriş ekranında altı rol (yönetici, organizatör, eğitmen, yardımcı eğitmen, jüri, öğrenci) için kapalı duran bir "Demo hesaplar" başlığı çıkar; tıklayınca açılır ve role basınca giriş yapılır. Siteyi açan **herkes** bu hesapları kullanabilir; bu yüzden:

- Yalnızca ödev/demo sunucusunda açın. Varsayılan `false`'tur.
- Demo yöneticisi ayrı bir hesaptır (`yonetici.demo@kamp.test`, şifresi yoktur). Yalnızca `@kamp.test` ile biten örnek hesapları yönetir: sizin yönetici hesabınıza, demo giriş hesaplarına ve gerçek e-posta adreslerine dokunamaz, gerçek adresleri kullanıcı ekranında göremez.
- Giriş kutusunda ve başvuru formunda "gerçek kişisel bilgi girme" uyarısı gösterilir.
- Ziyaretçiler örnek içeriği değiştirebilir. Örnek veriyi baştan kurmak için boş bir veritabanıyla yeniden yükleyin; seed komutu eklenen içeriği silmez.
- **Değerlendirme bitince** `DEMO_LOGIN` değerini `false` yapın (Vercel'de ardından Redeploy). Kutu kalkar, giriş adresi 404 döner, demo hesapları şifreyle de çalışmaz ve açık demo oturumları geçersiz olur.

Örnek tarihler verinin yüklendiği güne göre hesaplanır: açık başvuru yüklemeden 20 gün sonra kapanır. Teslim gününe yakın yükleyin ya da `ALLOW_DEMO_SEED=true` ile yeniden yayınlayıp tarihleri tazeleyin.

Bu sunucuda `npm run admin:create` gerekmez. Komut uygulamayla aynı sistem kullanıcısıyla çalıştırılmalıdır (dosyalar seçili depoya, varsayılan olarak `STORAGE_DIR` altına yazılır). `@kamp.test` adresleri gerçek değildir: onlara e-posta gönderilmez, kuyrukta "gönderilmedi" görünür. Gerçek etkinliğe geçerken boş bir veritabanıyla başlayın.

## Vercel'e kurulum

Sunucu yönetmeden yayınlama yolu. Bu yolda sürekli çalışan bir süreç ve disk yoktur; onların yerini şunlar alır:

| Gereksinim | Vercel'deki karşılığı |
| --- | --- |
| PostgreSQL | Neon (Vercel panelinden eklenir) |
| Dosya deposu | Özel Vercel Blob deposu (`STORAGE_DRIVER=vercel-blob`) |
| 4,5 MB istek sınırı | 4 MB'tan büyük dosyalar kısa ömürlü izinle tarayıcıdan doğrudan depoya yüklenir (`src/modules/direct-uploads`) |
| `npm run mail:worker` | E-postalar her işlemden hemen sonra gönderilir; süresi gelen işler 30 dakikada bir, temizlik günde bir `/api/cron` ile çalışır (`vercel.json`) |
| Ters vekil | Oyun alan adına gelen `/play/` dışındaki istekler ana siteye yönlendirilir (`next.config.ts`) |

### Adımlar

1. [vercel.com](https://vercel.com) hesabını GitHub ile açın, **Add New → Project** ile bu depoyu seçin. İlk derleme ayarlar eksik olduğu için başarısız olur; bu beklenir.
2. **Storage → Create → Neon**: bölge Frankfurt, ücretsiz plan. Yalnızca **Production** ortamına bağlayın. `DATABASE_URL` ve `DATABASE_URL_UNPOOLED` kendiliğinden eklenir.
3. **Storage → Create → Blob**: erişim **Private**, bölge Frankfurt. **Add a read-write token env var to this connection** seçeneğini işaretleyin; `BLOB_READ_WRITE_TOKEN` eklenir.
4. **Settings → Domains**: projenin adresine ek olarak oyunlar için ikinci bir `vercel.app` adresi ekleyin (ör. `gamejam-oyna.vercel.app`).
5. **Settings → Environment Variables** (yalnızca Production):

```bash
APP_ENV=production
APP_URL=https://<proje>.vercel.app
GAMES_ORIGIN=https://<oyun adresi>.vercel.app
STORAGE_DRIVER=vercel-blob
BETTER_AUTH_SECRET=<openssl rand -base64 32 çıktısı>
CRON_SECRET=<en az 16 karakterlik ayrı bir rastgele değer>
SMTP_HOST=... SMTP_PORT=587 SMTP_SECURE=false SMTP_USER=... SMTP_PASSWORD=... MAIL_FROM="Balıkesir Game Jam <...>"
```

   `NODE_ENV` eklemeyin: derleme araçları kurulmaz. Demo/teslim sitesi için yukarıdaki dört demo değişkenini ve `DEMO_LOGIN=true` satırını da ekleyin; örnek veri derleme sırasında yüklenir.
6. **Deployments → Redeploy**. Derleme önce migration'ları uygular (`npm run vercel-build`).
7. Demo verisi yüklendiyse `ALLOW_DEMO_SEED` ve `SEED_*` değişkenlerini silin. Kalırsa her yayında demo hesapların şifreleri yeniden yazılır. `DEMO_LOGIN` değerlendirme bitene kadar kalır, sonra `false` yapılır.

Bundan sonra `main` dalına birleştirilen her değişiklik kendiliğinden yayınlanır. Pull request'ler için önizleme derlemesi kapalıdır (`vercel.json` içindeki `git.deploymentEnabled`): önizleme canlı veritabanına bağlanmasın.

Demo verisi olmadan kurulan sitede ilk yönetici, canlı `DATABASE_URL` ile kendi bilgisayarınızdan `npm run admin:create` çalıştırılarak açılır.

### Sınırlar (ücretsiz plan)

- **Blob:** 1 GB depo, ayda 2.000 yazma, 10 GB indirme. Aşılırsa ücret kesilmez ama depo 30 gün kapanır. Bu yüzden bir oyun derlemesinde en fazla 300 dosya kabul edilir.
- **Neon:** 1 GB veritabanı, ayda 100 işlem saati; aşılırsa ay sonuna kadar durur.
- **Zamanlama:** zamanlanmış duyuru, sonuç ve hatırlatmalar 45 dakikaya kadar geç işlenebilir (30 dakikada bir çağrı ve Vercel'in 15 dakikalık kaydırması). Teslim, oylama ve başvuru son tarihleri her istekte denetlenir, gecikmez.
- **Virüs taraması:** ClamAV yoktur; tür, içerik, makro ve çalıştırılabilir dosya denetimi çalışır.
- Bağlantı noktası 25 kapalıdır; SMTP için 587 veya 465 kullanın.

Ayrıntı: [Vercel Functions](https://vercel.com/docs/functions/limitations), [Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing), [Vercel Schedules](https://vercel.com/docs/schedules/limits), [Neon](https://neon.com/faqs/free-plan-limits-and-quotas) (26 Aralık 2026'da kontrol edildi).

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
- [ ] `.env` izinleri 600; sunucuda `SEED_*` ve `ALLOW_DEMO_SEED` yok; gerçek etkinlikte `DEMO_LOGIN` yok veya `false`
