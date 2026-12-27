# Sürüm notları

## Yayınlanmamış

- Sitenin adı "Balıkesir Game Jam" oldu (sekme başlığı, üst menü, altbilgi, e-posta, rapor ve belgeler). Next.js simgesinin yerine piksel oyun kolu simgesi geldi.
- Demo hesabından çıkıp başka role geçerken giriş kutusunun "Giriliyor…" yazısında kilitli kalması düzeltildi. Çıkış artık giriş ekranını baştan yükler; önceki kullanıcının ekranları ve forma yazdığı bilgiler sekmede kalmaz.
- Bütün oyun sayfaları aynı düzende: küçük kapak ve yanında oyunu açan düğme. Sitede oynanan HTML5 oyunlar sayfaya gömülmez, "Oyunu oyna" ile yeni sekmede yalıtılmış açılır.
- Örnek kişilere (`@kamp.test`) e-posta gönderilmez; gönderen hesaba "adrese ulaşılamadı" iletileri dönmez.
- Altbilgideki dinozor şeridi oynanabilir: boşluk veya dokunmayla zıplama, engeller, skor ve yeniden başlatma.
- Giriş ekranında altı rol için şifresiz "Demo hesaplar" kutusu (`DEMO_LOGIN`, varsayılan kapalı). Ayrı ve sınırlı bir demo yöneticisi; kapatılınca üretimde bütün demo erişimi biter.
- Vercel'de yayınlama desteği: özel Vercel Blob deposu, büyük dosyaların tarayıcıdan doğrudan yüklenmesi, işlem sonrası e-posta gönderimi ve zamanlanmış çağrılar (`/api/cron`), `vercel.json`.
- Demo verisi seçili dosya deposuna yazılır (yerel disk, S3 veya Vercel Blob).
- Galeri: paylaşımda takım etiketleme (takımlar açıklandıktan sonra); takım üyeleri etiketi kaldırabilir.
- Raporlar: bölüm dağılımı (ekran, CSV/Excel, PDF) ve yıllık karşılaştırmada yıl filtresi.
- Oturum açmış kullanıcının bütün yazma işlemlerinde dakikalık hız sınırı.
- Teslim/demo sunucusunda açık izinle demo verisi (`ALLOW_DEMO_SEED`), yönetici şifresinden ayrı demo şifresi.
- Katılımcı panelinde yaratıcı girdi hatırlatması: eksik zorunlu girdi sayısı, son tarih ve forma bağlantı.
- "Takımım ve Game Jam" sayfasından ve çalışma alanından takım adı ve logosu düzenleme bölümüne doğrudan bağlantı.
- Yaratıcı girdi formu yalnızca girdi süresi açıkken gösterilir; takımlar açıklanınca girdiler takım kartlarında görünür.
- Davetten oyun teslimine kadar öğrenci akışını deneyen uçtan uca test.
- `npm run db:catalog` üretimde de çalışır; önceden canlı kurulum adımlarında hata veriyordu.
- Kullanılmayan bileşenler, kapalı sayfalar için "Yakında" menü düzeni ve ikinci bölüm giriş animasyonu kaldırıldı.

## 1.0.0 — 26 Aralık 2026 (ödev teslimi)

Dönem projesi metnindeki eksikler tamamlandı. Uygulama canlıya alınmadı.

**Eklenenler**
- Örnek veri: 2025 arşivinde dört oyun (biri sitede oynanan HTML5 örneği, üçü harici bağlantılı), dört takım, üç jüri, ödüller, halk oyu, eğitim programı, sponsorlar ve galeri; 2027 kampında transkriptli başvurular ve başvuru sahibi için takip bağlantısı.
- Etkinlik sayfasında bölüm sırası ve görünürlüğü, logo, jüri.
- Hakediş onay adımı: bekliyor, onaylandı, ödendi.
- Unity, Godot gibi motorlarla yapılan oyunların itch.io veya GitHub Releases bağlantısıyla teslimi; jüri, yayın onayı ve oyun sayfası bu teslimle de çalışır.
- Oyun türü, takım üyelerinin oyundaki görevi, yükleme ilerlemesi, takım logosu yükleme, galerilerde filtre ve sayfalama.
- Jüride eşitlik bozma ve zamanlanmış sonuç açıklama.
- Katılım onayı, son başvuru ve eğitim hatırlatmaları.
- Etkinlik başına medya kotası, isteğe bağlı ClamAV taraması.
- Eğitim takvimi, açık oturumları görme ve kapatma, sistem yöneticisi için denetim kaydı ekranı.
- Yük ölçümü (`npm run test:perf`) ve pull request kontrolleri (GitHub Actions).

**Değişenler**
- Başvuru sayfasındaki takip kutusu tek satırlık bir bağlantıya indirildi; e-posta alanı ayrı takip sayfasında.
- Demo hesapları rol başına bire indirildi; diğer kişiler yalnızca içerikte görünür.
- Etkinlik sayfası aşamasına uygun içerik gösterir: takımlar, oyunlar ve galeri Game Jam başlayınca açılır. Ziyaretçi "Yayında" yerine "Başvurular açık", "Eğitimler sürüyor" gibi gerçek durumu görür.
- SSS bölümünde görsel ile soru kutuları aynı hizada.
- Herkese açık örnek duyuru kaldırıldı.
- Etkinlik raporu ve aday sıralaması büyük veride yaklaşık dört kat hızlandı.

## 0.3.0 — 24 Aralık 2026
Gece kampüsü teması, tek adımda başvuru, başvuru arama ve filtreleri, taslak ön izleme.

## 0.2.0 — 23 Aralık 2026
Dosya yüklemeleri, Excel çıktısı, S3 desteği, kişisel veri saklama süresi.

## 0.1.0 — 22 Aralık 2026
Etkinlik, başvuru, kabul, eğitim, yoklama, hakediş, takım, yarışma, oyun, jüri, duyuru, medya, sertifika, sponsor, arşiv ve rapor modülleri.
