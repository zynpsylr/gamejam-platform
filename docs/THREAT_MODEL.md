# Tehdit analizi

STRIDE yaklaşımıyla, varlıklar ve güven sınırları üzerinden hazırlanmıştır (22 Aralık 2026). Her satırdaki önlem kodda uygulanmıştır ve ilgili test dosyası belirtilmiştir.

## Korunan varlıklar

- Öğrenci kişisel verileri: başvuru formu (ad, öğrenci no, telefon, not ortalaması), transkript dosyaları, e-posta.
- Eğitmen ücretleri ve hakedişler, bütçe kayıtları.
- Yarışma teması (açıklanma anından önce gizli), jüri puanları, sonuçlar.
- Sertifikaların bütünlüğü (sahte veya değiştirilmiş belge).
- Hesaplar ve oturumlar; sistem yöneticisi yetkisi.
- Etkinlik içerikleri (oyun dosyaları, medya).

## Güven sınırları

1. Tarayıcı ↔ uygulama sunucusu (HTTPS, oturum çerezi).
2. Uygulama ↔ PostgreSQL (yalnızca sunucu, Prisma).
3. Uygulama ↔ dosya deposu (`STORAGE_DIR`, yalnızca sunucu).
4. Uygulama ↔ yüklenen HTML5 oyun kodu (ayrı origin + sandbox).
5. Uygulama ↔ SMTP ve GitHub API (dış servis; başarısızlık temel işlevleri durdurmaz).

## Tehditler ve önlemler

| STRIDE | Tehdit | Önlem | Doğrulama |
| --- | --- | --- | --- |
| Kimlik sahteciliği | Şifre deneme | Better Auth hız sınırı (giriş 10/dk, sıfırlama 5/5 dk); oturum açmış kullanıcının yazma işlemleri dakikada 120 ile sınırlı (`lib/rate-limit.ts`), açık kayıt kapalı, hesaplar yönetici tarafından açılır | `tests/e2e/auth-and-access.spec.ts` |
| Kimlik sahteciliği | Başvuruda başka öğrencinin e-postası | Başvurudan önce doğrulama adımı yoktur (proje sahibinin kararı, 24 Aralık 2026). Kurumsal alan adı, e-posta/öğrenci numarası uyumu, tekillik ve hız sınırı gönderimde kontrol edilir. Adresin gerçek sahibine kişisel bağlantı gider; açınca önceki oturum kapanır ve başvuru ona geçer. Açılıp açılmadığını organizatör görür. Kalan risk: biri başkasının adresiyle başvuru yapabilir; öğrencilik transkriptten ayrıca kontrol edilir | `tests/integration/applications.test.ts` |
| Bilgi ifşası | E-posta adresini yazarak başkasının başvurusunu açma | Var olan başvuru yalnızca oturumla açılır ve değişir; bağlantı isteği başvurunun varlığını söylemez. Tam form gönderiminde "zaten başvuru yapılmış" yanıtı bilinçli olarak verilir ve hız sınırlıdır | `tests/integration/applications.test.ts` |
| Kimlik sahteciliği | Yoklamada başkası adına QR | QR kodu süreli, yalnızca özeti saklanır, giriş yapmış katılımcıya bağlı, oturum başına tek kayıt | `tests/integration/training-camp.test.ts` |
| Kurcalama | Jüri başka jürinin puanını değiştirir | Atama sahipliği sunucuda; onaylı değerlendirme kilitli; iyimser sürüm | `tests/integration/jury.test.ts` |
| Kurcalama | Son teslimden sonra oyun değiştirme | Sürümler değişmez; teslim penceresi sunucuda; jüri kesinleşmiş sürümü görür | `tests/integration/games.test.ts` |
| Kurcalama | Sahte sertifika | Benzersiz numara (DB dizisi), 100 bit doğrulama kodu, içerik özeti, genel doğrulama sayfası, iptal durumu | `tests/integration/certificates.test.ts` |
| Kurcalama | CSV formül enjeksiyonu | `=,+,-,@` ile başlayan hücreler kaçışlanır | `tests/unit/csv.test.ts` |
| İnkâr | Kritik değişikliğin sahibinin bilinmemesi | Durum değişiklikleri aynı transaction'da `AuditLog`'a yazılır | modül testlerinde denetim kaydı kontrolleri |
| Bilgi ifşası | Yetkisiz kayda erişim (IDOR) | Her sorgu/aksiyon sunucuda yetki kontrolü; yetkisiz erişim "bulunamadı" (varlık sızdırılmaz) | tüm entegrasyon testleri, `auth-and-access.spec.ts` |
| Bilgi ifşası | Temanın erken sızması | Açıklanma anından önce tema hiçbir yetkisiz yanıtta (HTML kaynağı dahil) yok | `tests/integration/competition.test.ts` |
| Bilgi ifşası | Eğitmen başka eğitmenin ücretini görür | Hakediş sorguları kişiye süzülür | `tests/integration/training-camp.test.ts` |
| Bilgi ifşası | Raporlarda kişisel veri | Raporlar ve arşiv özeti yalnızca toplam döndürür | `tests/integration/reports.test.ts`, `archive.test.ts` |
| Bilgi ifşası | Medyada konum/EXIF | Görseller sharp ile yeniden kodlanır, meta veri silinir | `tests/integration/media.test.ts` |
| Bilgi ifşası | Hata ayrıntısı | `AppError` dışındaki hatalar kullanıcıya genel mesajla döner; stack trace gösterilmez | `src/lib/action.ts` |
| Hizmet engelleme | Büyük dosya / ZIP bombası | Boyut, dosya sayısı, açılmış toplam boyut ve sıkıştırma oranı sınırları; Content-Length ön kontrolü | `tests/unit/game-build.test.ts` |
| Kurcalama | Zararlı yazılım içeren dosya | Tür, içerik ve arşiv denetimi; isteğe bağlı ClamAV taraması, tarayıcıya ulaşılamazsa yükleme reddedilir | `tests/unit/virus-scan.test.ts` |
| Kimlik sahteciliği | Çalınan veya unutulan oturum | Kullanıcı açık oturumlarını görür ve kapatır | `tests/integration/audit-sessions.test.ts` |
| Hizmet engelleme | Depoyu medya ile doldurma | Etkinlik kotası satır kilidiyle uygulanır | `tests/integration/media.test.ts` |
| Hizmet engelleme | Yükleme spam'i | Kişi başı bekleyen medya sınırı, onay kuyruğu | `tests/integration/media.test.ts` |
| Yetki yükseltme | Yüklenen oyunun uygulama oturumunu çalması | Oyunlar ayrı origin'den (`GAMES_ORIGIN`), CSP `sandbox` ve imzalı, süreli adresle sunulur; ana sitede `frame-ancestors` sınırlı | `tests/e2e/games.spec.ts` |
| Hizmet engelleme, yetki yükseltme | Doğrudan yükleme izninin kötüye kullanılması (Vercel) | İzin tek rastgele anahtara, en büyük boyuta ve 15 dakikaya bağlı; oturum, takım üyeliği ya da açık başvuru ister; saatlik sınır (kullanıcı 30, başvuru için adres başına 20). Dosya bir kez, yalnızca verildiği amaçla okunur | `tests/integration/direct-uploads.test.ts` |
| Yetki yükseltme | Zamanlanmış iş adreslerinin dışarıdan çağrılması | `CRON_SECRET` sabit süreli karşılaştırılır; yoksa ya da yanlışsa 404 | `tests/integration/cron.test.ts` |
| Yetki yükseltme | Menü gizli ama aksiyon açık | Yetki menüde değil servis katmanında; her `"use server"` aksiyonu oturumu doğrular (başvuru akışı hariç: o akış imzalı başvuru çerezini doğrular) | kod taraması (bkz. güvenlik raporu) |
| Yetki yükseltme | Açık yönlendirme ile oturum avı | `next` parametresi yalnızca uygulama içi yol; `//` ve `/\` reddedilir | `tests/unit/safe-redirect.test.ts` |
| Yetki yükseltme | Herkese açık demo yöneticisinin kötüye kullanılması (`DEMO_LOGIN`) | Varsayılan kapalı; ayrı hesap; yalnızca `@kamp.test` hesaplarını yönetir (site sahibini pasifleştiremez, kalıcı yönetici açamaz, yabancı adrese aktivasyon e-postası gönderemez), gerçek adresler gizlenir; giriş 30/dk ile sınırlı ve denetim kaydına yazılır. Kapatılınca açık demo oturumları da geçersiz | `tests/integration/demo-login.test.ts`, `tests/e2e/demo-login.spec.ts` |

## Kalan riskler

- `DEMO_LOGIN` açıkken siteye giren herkes örnek etkinliklerin içeriğini değiştirebilir, forma yazılan başvuruları görebilir ve başvurusu olan adreslere etkinlik e-postası gönderilmesine yol açabilir. Bu yüzden yalnızca demo sunucusunda ve değerlendirme süresince açılır; giriş kutusu ve başvuru formu uyarır.
- CSP'de `script-src 'unsafe-inline'` (bkz. güvenlik raporu, kabul edilen risk).
- Kötü niyetli bir organizatör kendi etkinliğinin verilerini değiştirebilir; denetim kaydı ile izlenir, sistem yöneticisi geri alabilir.
- SMTP ve yedekleme dış servislerdir; yapılandırmaları kurumun sorumluluğundadır.
