# Test raporu

Son koşu: 26 Aralık 2026, `claude/project-thread-9owr1q` dalı. Bu rapordaki tüm sayılar gerçek çalıştırma çıktısından alınmıştır.

| Komut | Sonuç |
| --- | --- |
| `npm run lint` | Temiz (0 hata, 0 uyarı) |
| `npm run typecheck` | 0 hata |
| `npm run test` (Vitest, gerçek `gamejam_test` PostgreSQL veritabanı) | **48 dosya, 260 test, 260 geçti** (ayrı veritabanlarında üç paralel parça, `TEST_DATABASE_URL`) |
| `npm run build` (üretim derlemesi, `.env.test` ile) | Başarılı |
| `npm run test:e2e` (Playwright, Chromium, `next start` üzerinde, seed verisiyle) | **59 test, 59 geçti** (dört paralel parça, `E2E_ENV_FILE`) |
| `npm run test:perf` | 9 sayfa, 1.800 istek, 0 hata ([PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md)) |

**Kararsız test notu:** `tests/e2e/jury.spec.ts` içindeki "organizatör ölçüt ve atama yapar…" testi 22 Aralık'ta 4 tam koşuda "Taslak kaydedildi." mesajını 5 saniyede göremeyerek düştü. Hata anında form etkin ve puan girili, ama mesaj yoktu. Test tek başına ve alt kümelerle her seferinde geçti.

Yapılanlar:

1. Jüri formu sayfa etkileşimli olana kadar kilitli tutuluyor. Erken basılan düğme artık işlemi kaybetmiyor.
2. Test, puan girmeden önce sayfanın ağ trafiği bitene kadar (oyun çerçevesi dahil) bekliyor. Bu bir kullanıcının davranışına denk geliyor.

Bundan sonraki 2 tam koşuda 48/48 geçti. Kök neden kesin bulunamadı. Sayfa yüklenirken çok hızlı yapılan ilk kayıtta onay mesajının görünmemesi olasılığı ürün tarafında açık bir madde olarak LIMITATIONS.md'de duruyor.

## Test türleri

- **Birim** (`tests/unit`): saf iş kuralları. Örnekler: sıralama ve eşitlik kuralları, takım oluşturma, hakediş hesabı, ZIP güvenliği, tarih/saat dilimi, CSV kaçışı, para girişi, güvenli yönlendirme, rapor hesapları, Excel çıktısı, dosya deposu (yerel ve S3 taklidi), seviye renklerinin kontrastı.
- **Entegrasyon** (`tests/integration`): servis ve sorgular gerçek veritabanında çalışır. Kapsadıkları: yetki, transaction, eşzamanlılık, denetim kaydı ve e-posta kuyruğu. Yalnızca SMTP gönderimi taklit edilir.
- **Uçtan uca** (`tests/e2e`): tarayıcıda gerçek kullanıcı akışları. Kapsadıkları: rollerle giriş, formlar, dosya yükleme, oyun oynatma, PDF/CSV indirme.

## 24 kritik kabul senaryosu

| # | Senaryo | Test(ler) |
| --- | --- | --- |
| 1 | Mükerrer başvuru engellenir | `integration/applications.test.ts`: "aynı öğrenci numarasının başka e-postayla mükerrer başvurusunu engeller", "eşzamanlı gönderimde tek kayıt oluşturur…" |
| 2 | Son kontenjana eş zamanlı kabulde kontenjan aşılmaz | `integration/admissions.test.ts`: "aynı anda iki yayın kontenjanı aşamaz", "eşzamanlı yedek daveti kontenjanı aşmaz" |
| 3 | Önceki yıllarda reddedilmiş aday tespit edilir | `integration/admissions.test.ts`: "önceki etkinlikte kabul edilmeyen aday için öncelik puanı…"; `unit/ranking.test.ts`; `integration/reports.test.ts` (tekrar başvuru) |
| 4 | E-posta hatasında kabul kaydı korunur, tekrar gönderilir | `integration/acceptance.test.ts` #4; `integration/applications.test.ts`: "SMTP hatasında yeniden dener ve beşinci denemede başarısız işaretler"; `integration/users.test.ts`: "e-posta gönderimi başarısız olsa da…" |
| 5 | Tek kullanımlık aktivasyon yeniden kullanılamaz | `integration/users.test.ts`: "aktivasyon bağlantısı … tek kullanımlıktır", "süresi dolmuş aktivasyon bağlantısı kullanılamaz"; `integration/applications.test.ts`: "süresi dolan, yenisiyle değişen bağlantıyı ve süresi dolan oturumu reddeder" |
| 6 | Başkasının transkriptine erişilemez | `integration/applications.test.ts`: "organizatörün etkinlik ve dosya erişimini sınırlar; transkript public değildir"; `e2e/application.spec.ts` (özel transkript) |
| 7 | Yetkisiz etkinliğe erişilemez | `integration/authorization.test.ts` (8 test); `e2e/auth-and-access.spec.ts`: "organizatör yalnızca kendi etkinliğini görür…" |
| 8 | Süresi dolmuş QR reddedilir | `unit/training-rules.test.ts`: "süresi dolmuş veya kapalı QR kullanılamaz"; `integration/training-camp.test.ts`: "QR yoklama: … süresi dolmuş kod engeli" |
| 9 | Mükerrer yoklama engellenir | `integration/training-camp.test.ts`: "QR yoklama: … mükerrer …" |
| 10 | Yetersiz tasarımcıda tutarsız takım oluşmaz | `unit/team-generation.test.ts`: "yetersiz tasarımcı varsa…"; `integration/teams.test.ts`: "… yetersiz tasarımcıda takım oluşmaz" |
| 11 | Yarışma teması erken okunamaz | `integration/competition.test.ts`: "tema açıklanma anından önce hiçbir katılımcı yanıtına girmez…"; `e2e/competition.spec.ts` (sayfa kaynağı dahil) |
| 12 | Takımdan ayrılanın yetkileri güncellenir | `integration/teams.test.ts`: "ayrılan üyenin takım yetkisi hemen biter…" |
| 13 | Son tarih sonrası yetkisiz teslim engellenir | `integration/games.test.ts`: "teslim süresi dolunca takım hiçbir şeyi değiştiremez…"; `e2e/games.spec.ts`: "… süre dolunca teslim kilitlenir" |
| 14 | Başka jürinin puanı değiştirilemez | `integration/jury.test.ts`: "atama: … jüri yalnızca kendi atamasını görür ve değerlendirir; onay kilitler…" |
| 15 | Geçersiz kriter ağırlıkları reddedilir | `integration/acceptance.test.ts` #15 (jüri); `integration/admissions.test.ts`: "kriterleri yalnızca organizatör yönetir; ağırlık aralığı…" (başvuru) |
| 16 | Onaylı hakediş geçmişe dönük değişmez | `integration/training-camp.test.ts`: "süre onayında ücret dondurulur, sonraki ücret değişikliği onaylı tutarı etkilemez" |
| 17 | Süre düzeltmeleri denetlenebilir | `integration/training-camp.test.ts`: "iptal edilen hakediş süre onayını yeniden açar…" (denetim kaydı sayımı), "manuel yoklama düzeltmesi gerekçe ister, geçmişi korur" |
| 18 | Başka kişinin ücret bilgisine erişilemez | `integration/training-camp.test.ts`: "eğitmen yalnızca kendini görür"; `e2e/training.spec.ts`: "eğitmen yalnızca kendi hakedişini görür" |
| 19 | Zararlı ve izinsiz dosyalar reddedilir | `unit/game-build.test.ts` (yol aşımı, çalıştırılabilir dosya, ZIP bombası); `integration/applications.test.ts` (PDF içeriği, JavaScript'li PDF, boyut); `integration/acceptance.test.ts` #19 (sahte JPEG, betikli SVG) |
| 20 | Yeni tema geçmiş etkinliği etkilemez | `integration/events.test.ts`: "kopyalama ayarları, temayı ve SSS'yi taşır…; kaynak etkinlik değişmez"; `integration/events.test.ts`: "arşivlenmiş etkinlik düzenlenemez"; `e2e/events.spec.ts`: "etkinlik detayı kendi temasıyla açılır, arşiv korunur…" |
| 21 | GitHub API kesintisinde sistem çalışır | `integration/acceptance.test.ts` #21 (bağlantı hatası, 403, zaman aşımı) |
| 22 | İptal edilen sertifika geçersiz gösterilir | `integration/certificates.test.ts`: "… iptal edilen belge doğrulamada iptal görünür ve yeniden verilebilir"; `e2e/certificates.spec.ts` |
| 23 | HTML5 oyunlar izole çalışır | `e2e/games.spec.ts`: "yayınlanmış oyun galeride; HTML5 oyun yalıtılmış çerçevede çalışır, imzasız/kurcalanmış adres 404"; `integration/games.test.ts`: "oynatma imzası sürüme ve süreye bağlıdır" |
| 24 | Eş zamanlı halk oylamasında tutarlılık | `integration/acceptance.test.ts` #24 (12 paralel oy + aynı kişiden 3 eşzamanlı oy → kişi başı tek kayıt) |

## Çalıştırma

```bash
# .env.test içinde ayrı bir test veritabanı (adı _test ile biter) tanımlı olmalıdır
npm run test
set -a && . ./.env.test && set +a && npm run build
PLAYWRIGHT_CHROME_PATH=/path/to/chromium npm run test:e2e
```

E2E global kurulumu test veritabanına migration uygular ve seed çalıştırır. Yardımcı SQL fonksiyonları yalnızca adı `_test` ile biten veritabanında çalışır.

## 26 Aralık 2026 eklemeleri

- `unit`: eğitim takvimi, ana sayfa bölüm düzeni, virüs taraması istemcisi, ziyaretçiye gösterilen aşama.
- `integration`: denetim kaydı ekranı ve oturum kapatma, hakediş onay adımı, jüri eşitlik bozma ve zamanlanmış sonuç, hatırlatmalar, medya kotası, eş zamanlı oyun yükleme ve teslim.
- `e2e/demo-content.spec.ts`: arşiv etkinliği ve oyun türü filtresi, takvim ve oturum kapatma, aşamasına uygun etkinlik sayfası, denetim kaydı yetkisi, örnek başvurular.
- `integration`: takım etiketleme, bölüm raporu ve yıl filtresi, yazma işlemi hız sınırı, üretimde demo verisi izni.
- `e2e`: galeride takım etiketi, yıllık karşılaştırmada yıl filtresi.
- Üretim ayarlarıyla deneme (`APP_ENV=production`, boş veritabanı): migration, izinli demo verisi, sayfalar, beş demo hesabı ve yönetici girişi, `Secure` çerez ve güvenlik başlıkları çalıştı. Gerçek HTTPS alan adı ve gerçek SMTP ile denenmedi.
