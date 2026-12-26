# Yedekleme ve geri yükleme

Kalıcı veri iki yerdedir ve **birlikte** yedeklenmelidir:

1. PostgreSQL veritabanı (tüm kayıtlar, denetim kaydı, e-posta kuyruğu)
2. `STORAGE_DIR` (transkriptler, medya, oyun sürümleri, logolar, profil ve etkinlik görselleri, eğitim materyalleri). Veritabanında yalnızca dosya anahtarı ve SHA-256 özeti tutulur.

## Günlük yedek (örnek betik)

```bash
#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date +%F)
DEST=/backup/gamejam/$STAMP
mkdir -p "$DEST"
pg_dump --format=custom --no-owner "$DATABASE_URL" > "$DEST/db.dump"
tar -C /srv/gamejam -czf "$DEST/storage.tgz" storage
sha256sum "$DEST"/* > "$DEST/SHA256SUMS"
find /backup/gamejam -maxdepth 1 -type d -mtime +30 -exec rm -rf {} +   # 30 günden eski yedekler
```

Önce veritabanı, sonra disk alınır: arada yüklenen bir dosya yedekte fazladan bulunabilir ama veritabanında kaydı olan dosya eksik olmaz. Yedekler sunucudan ayrı bir yere (kurum yedek sunucusu) kopyalanmalı ve şifreli saklanmalıdır; içinde kişisel veri (transkript, telefon, not ortalaması) vardır.

## Geri yükleme

Boş bir veritabanına:

```bash
createdb gamejam_restore
pg_restore --no-owner --dbname=gamejam_restore /backup/gamejam/2027-01-15/db.dump
tar -C /srv/gamejam -xzf /backup/gamejam/2027-01-15/storage.tgz
DATABASE_URL=postgresql://.../gamejam_restore npx prisma migrate status   # şema güncel mi
```

Ardından `.env` içindeki `DATABASE_URL` geri yüklenen veritabanına çevrilir, web ve işçi yeniden başlatılır. Var olan üretim veritabanının üzerine `pg_restore --clean` uygulamayın; önce ayrı veritabanına açıp kontrol edin.

## Deneme

Yedeğin işe yaradığı ancak geri yükleyerek anlaşılır. Her dönem başında (etkinlik öncesi) bir yedek, ayrı bir sunucuda yukarıdaki adımlarla açılıp giriş, başvuru listesi, bir transkript indirme ve bir oyun oynatma kontrol edilmelidir.

## Bu projede yapılanlar ve yapılmayanlar

- Uygulama kişisel veri saklama süresi dışında veri silmez: kayıtlar pasifleştirilir, iptal edilir veya arşivlenir; demo seed mevcut veriyi silmez.
- Otomatik yedekleme betiği ve zamanlaması **kurulmadı**; sunucu kurulurken yukarıdaki betik cron/systemd timer ile çalıştırılmalıdır.
- Kişisel veri saklama süresi kurum politikasıyla belirlenmelidir (`DATA_RETENTION_MONTHS`, DEPLOYMENT.md). Silinen veriler eski yedeklerde yedek süresi (örnekte 30 gün) dolana kadar kalır; yedekten geri dönülürse `npm run retention -- --apply` yeniden çalıştırılmalıdır.
- S3 deposu kullanılıyorsa `STORAGE_DIR` yerine kova yedeklenir (sürümleme veya ayrı kovaya eşitleme).
