# Oyun Geliştirme Kampı ve Game Jam Yönetim Platformu — Gereksinimler

> Bu belge projenin **ana gereksinim kaynağıdır**. Proje sahibinin (Zeynep) ilettiği gereksinim dokümanının içeriğini korur.
> Gereksinimlerde değişiklik olursa önce bu dosya güncellenir, sonra kod.

Bu proje Balıkesir Üniversitesi bünyesinde düzenlenen Oyun Geliştirme Kampı ve Game Jam etkinliklerinin başvuru aşamasından sonuçların açıklanmasına ve arşivlenmesine kadar bütün süreçlerinin yönetildiği bir web uygulamasıdır.

Amaç yalnızca bir dönem projesi veya görsel prototip değil; sonraki yıllarda da kullanılabilecek, dinamik, güvenli, sürdürülebilir ve gerçekten çalışan bir uygulamadır.

## 1. Genel geliştirme yaklaşımı

- Proje modül modül ve sayfa sayfa geliştirilir; bütün proje tek seferde oluşturulmaz.
- Önce sağlam bir mimari, veritabanı ve ortak uygulama altyapısı oluşturulur.
- Gelecekteki modüller dikkate alınır ancak henüz ihtiyaç duyulmayan kod ve tablolar oluşturulmaz.
- Gereksiz soyutlamalardan, karmaşık tasarım desenlerinden ve tekrar eden kodlardan kaçınılır.
- Arayüz, iş mantığı ve veri erişimi birbirinden ayrılır.
- İşlemler gerçek veritabanı üzerinden çalışır.
- Sahte API, çalışmayan buton, yapay başarı mesajı veya yalnızca görsel olarak çalışan özellik oluşturulmaz.
- Mevcut proje varsa önce dosya yapısı, bağımlılıklar ve kod incelenir; çalışan yapılar gerekçesiz değiştirilmez.
- Her aşamanın sonunda yapılan değişiklikler, oluşturulan dosyalar, teknik kararlar ve test sonuçları açıklanır.

## 2. Teknoloji seti

| Alan | Teknoloji |
|---|---|
| Full-stack framework | Next.js App Router |
| Frontend | React |
| Dil | TypeScript |
| Veritabanı | PostgreSQL |
| ORM | Prisma |
| CSS | Tailwind CSS |
| UI bileşenleri | shadcn/ui |
| Form | React Hook Form |
| Doğrulama | Zod |
| Kimlik doğrulama | Better Auth |
| E-posta | Nodemailer + SMTP |
| Dosya depolama | S3 uyumlu depolama |
| İkonlar | Lucide React |
| Grafikler | Recharts |
| Birim/entegrasyon testi | Vitest |
| E2E test | Playwright |
| Paket yönetimi | npm |
| Versiyon kontrolü | Git + GitHub |

- Birbirleriyle uyumlu, kararlı ve desteklenen sürümler seçilir. Uyumsuzluk varsa alternatif gerekçelendirilir.
- Gereksiz bağımlılık eklenmez. Başlangıçta Redis, Kubernetes, mikroservis veya ayrı frontend/backend projesi oluşturulmaz.
- Docker isteğe bağlıdır; geliştirme için zorunlu olmamalıdır.

## 3. Yazılım mimarisi

Modüler monolit. Üç arayüz aynı uygulama içinde, ortak bileşenlerle:

1. Herkese açık web sitesi
2. Giriş yapan kullanıcıların paneli
3. Yönetim paneli

Next.js sayfalarında doğrudan veritabanı sorgusu ve karmaşık iş kuralı yazılmaz.

| Katman | Sorumluluk |
|---|---|
| Page / component | Arayüz ve kullanıcı etkileşimi |
| Route handler / server action | İsteklerin karşılanması |
| Schema | Gelen verinin doğrulanması |
| Service | İş mantığı ve iş kuralları |
| Repository / query | Veri erişimi |
| Authorization | Rol, etkinlik ve kaynak bazlı yetki |
| Background jobs | E-posta ve zamanlanmış işler |
| Database | Veri bütünlüğü ve ilişkiler |

Her basit CRUD için gereksiz sınıf/katman oluşturulmaz, ancak modüller arası sorumluluk ayrımı korunur.

## 4. Hedef klasör yapısı

```
game-jam-platform/
├── prisma/ (schema.prisma, migrations/, seed.ts)
├── public/ (images/, icons/)
├── src/
│   ├── app/ ((public)/, (auth)/, (panel)/dashboard/, (admin)/admin/, api/, layout.tsx, globals.css)
│   ├── components/ (ui/, layout/, shared/, forms/, tables/)
│   ├── modules/ (auth, users, events, applications, admissions, trainings, attendance,
│   │             creative-inputs, teams, game-jam, submissions, evaluations, payments,
│   │             announcements, notifications, media, certificates, sponsors, resources,
│   │             budget, reports)
│   ├── lib/ (db.ts, auth.ts, authorization.ts, env.ts, errors.ts, mail.ts, storage.ts)
│   ├── hooks/ types/ config/ utils/ jobs/
├── tests/ (unit/, integration/, e2e/)
├── docs/
├── .env.example, .gitignore, package.json, README.md
```

Henüz geliştirilmeyen modüller için boş dosya oluşturulmaz; yapı hedef mimariyi gösterir.

## 5. Veritabanı tasarımı

- PostgreSQL; localStorage veya JSON dosyaları ana veri kaynağı olamaz.
- İlişkisel ve normalize. Merkezde **Event** bulunur; başvuru, eğitim, takım, oyun, değerlendirme, sertifika, bütçe vb. bir etkinliğe bağlıdır.
- Bir kullanıcı birden fazla etkinlikte, her birinde farklı rollerle yer alabilir.

**İlk aşama modelleri:** User, Role, UserRole, Event, EventMembership, EventTheme, EventSettings, EventFaq, AuditLog + Better Auth'un gerektirdiği session, account, verification modelleri.

**Sonraki modüller (öneri):**
- Başvuru ve kabul: Faculty, Department, ApplicationFormField, Application, ApplicationAnswer, ApplicationReview, ApplicationCriterion, Admission
- Eğitim ve yoklama: Training, TrainingInstructor, TrainingMaterial, TrainingQuestion, TrainingAnswer, TrainingFeedback, Attendance, AttendanceSession, AttendanceHistory
- Takım ve yarışma: CreativeInputField, CreativeInput, Team, TeamMember, TeamGenerationHistory, TeamTask, Devlog, SupportRequest, GameJam
- Oyun ve değerlendirme: Game, GameSubmission, GameAsset, JuryAssignment, EvaluationCriterion, Evaluation, EvaluationScore, Award, PublicVote
- Hakediş: InstructorRate, TrainingDurationApproval, InstructorPayment, PaymentHistory
- Diğer: Announcement, Notification, EmailTemplate, EmailLog, BackgroundJob, MediaPost, MediaAlbum, MediaComment, MediaLike, MediaTag, MediaReport, CertificateTemplate, Certificate, Sponsor, BudgetTransaction, Equipment, EquipmentAllocation, WorkspaceAllocation, CateringPlan, OrganizationTask

Bunlar öneridir; isim ve ilişkiler gerçek iş kurallarına göre düzenlenir, aynı işi yapan gereksiz tablo oluşturulmaz.

**Veritabanı kuralları**
- Doğru PK/FK ilişkileri; uygun yerlerde UUID; birleşik unique constraint'ler.
- Aynı öğrencinin aynı etkinliğe ikinci başvurusu veritabanı seviyesinde engellenir.
- Aynı oturum için mükerrer yoklama, mükerrer jüri değerlendirmesi ve halk oylaması engellenir.
- Bir katılımcının bir etkinlikte yetkisiz şekilde birden fazla aktif takımda olması engellenir.
- Sık filtrelenen FK ve tarih alanlarına indeks.
- Kritik işlemlerde transaction ve eş zamanlılık kontrolü. Kontenjan kontrolü yalnızca frontend'de yapılmaz.
- Para/hakediş için Decimal.
- Tarihler UTC saklanır, Türkiye saat diliminde gösterilir.
- Gereken modellerde createdAt/updatedAt.
- Geçmişi korunması gereken kayıtlarda fiziksel silme yerine arşivleme/pasifleştirme.
- Şema değişiklikleri Prisma migration ile.
- Geliştirme, test ve üretim veritabanları ayrı.

## 6. Kullanıcı ve yetki yönetimi

Roller: SYSTEM_ADMIN (sistem yöneticisi), ORGANIZER (organizatör), INSTRUCTOR (eğitmen), ASSISTANT_INSTRUCTOR (yardımcı eğitmen), JURY (jüri), PARTICIPANT (katılımcı), APPLICANT (başvuru sahibi), VISITOR (ziyaretçi — kimliği doğrulanmamış kullanıcı, hesap gerekmez).

- SYSTEM_ADMIN global yetkilidir. Organizatör, eğitmen, jüri ve katılımcı yetkileri etkinlik bazlıdır.
- Rol, User tablosunda tek bir alanla sınırlandırılmaz (ör. 2026'da eğitmen, başka etkinlikte organizatör).
- Yetkilendirme üç seviyede: rol, etkinlik, kaynak sahipliği.
- Organizatör yalnızca yetkili olduğu etkinliğin verisini görür. Katılımcı başka öğrencinin başvurusunu veya başka takımın özel alanını göremez.
- Menüleri gizlemek yetkilendirme değildir; backend'de her korunan işlem kontrol edilir.
- Tek ortak giriş ekranı.
- Başvuru sahipleri doğrulanmış e-posta üzerinden güvenli bağlantıyla başvurularını takip eder.
- Kabul edilen öğrencinin hesabı varsa yeniden kullanılır; yoksa oluşturulur ve süreli, tek kullanımlık aktivasyon bağlantısı gönderilir.
- Genel "kayıt ol" ekranı yoktur. Eğitmen, jüri ve organizatör hesaplarını yetkili kişiler oluşturur.

## 7. Dinamik etkinlik yönetimi

- Sistem tek bir etkinlik için değildir; aynı yıl birden fazla etkinlik olabilir, geçmiş etkinlikler erişilebilir kalır.
- **Yayın durumu** ile **operasyonel aşama** ayrı kavramlardır.
  - Yayın durumları: Taslak, Yayında, Arşivlendi.
  - Operasyonel aşamalar: Başvuru öncesi, Başvuru, Aday değerlendirme, Katılım onayı, Eğitim, Takım oluşturma, Yarışma, Jüri değerlendirmesi, Sonuç, Tamamlandı.
- Aşamalar tarih ve iş akışı durumuna göre yönetilir; çelişkili tarihler ve geçersiz geçişler engellenir.
- Kaynak koduna sabitlenmeyecek değerler (etkinlik bazlı, yönetim panelinden düzenlenir): etkinlik adı ve yılı, tarihler, programcı/tasarımcı kontenjanları, başvuru formu alanları, başvuru değerlendirme kriterleri, öncelik kuralları, takım sayısı ve üye dağılımı, devam zorunluluğu, yaratıcı girdi türleri ve sayıları, eğitmen ücretleri, yarışma teması ve süresi, jüri kriterleri ve ağırlıkları, ödül kategorileri, sertifika koşulları, görsel tema ve görünürlük ayarları.
- Yeni etkinlik oluşturulurken önceki etkinliğin ayarları kopyalanabilir; başvuru, katılımcı, ödeme, değerlendirme verileri kopyalanmaz.
- Geçmiş etkinliklerin temaları ve onaylı kayıtları sonraki değişikliklerden etkilenmez.

## 8. Sayfa yapısı (34 mantıksal ekran grubu)

### A. Herkese açık web sitesi
1. **Ana Sayfa** — etkinlik adı, logo, kapak, açıklama, tarih, konum, geri sayım, başvuru butonu, aşamalar, eğitmenler, organizatörler, sponsorlar, SSS, iletişim. İçerik veritabanından gelir; birden fazla aktif etkinlikte seçim sunulur.
2. **Etkinlikler ve Arşiv** — kartlar, arama, yıl ve durum filtreleri, aktif/geçmiş etkinlikler.
3. **Etkinlik Detay** — genel bilgiler, kurallar, program, ekip, yayınlanmış takımlar, oyunlar, sonuçlar, ödüller, galeri, sponsorlar. Geçmiş etkinlikler kendi temalarını korur.
4. **Başvuru Formu** — zorunlu: ad soyad, öğrenci no, telefon, üniversite e-postası, fakülte/yüksekokul, bölüm, sınıf, not ortalaması, programcı/tasarımcı kategorisi, en fazla 10 MB transkript. İsteğe bağlı: GitHub, portfolyo, oyun geliştirme deneyimi, bilinen teknolojiler, motivasyon. Dinamik alanlar, e-posta doğrulama, öğrenci durumunun yetkili kişi tarafından kontrolü, mükerrer başvuru engeli. Olmayan OBS entegrasyonu varmış gibi gösterilmez.
5. **Başvuru Takibi** — durum, değerlendirme sonucu, asil/yedek, katılım onayı/reddi, davet son tarihi.
6. **Oyunlar ve Oyun Detay** — liste, filtre, kapak, açıklama, ekran görüntüleri, video, motor, teknolojiler, ekip, GitHub, oynanış, indirme, güvenli HTML5 oynatma, halk oylaması.
7. **Medya ve Galeri** — fotoğraf/video, albüm, açıklama, beğeni, yorum, etiket, içerik bildirimi, görünürlük, büyük ekran paylaşım duvarı.
8. **Belge Doğrulama** — benzersiz belge numarası veya QR ile sertifika geçerliliği.
9. **Giriş ve Hesap İşlemleri** — giriş, şifre unutma, şifre sıfırlama, hesap aktivasyonu.

### B. Kullanıcı paneli (menüler role ve etkinlik aşamasına göre)
10. **Dashboard** — role özel özet, etkinlik aşaması, yaklaşan işlemler, eğitimler, duyurular, bekleyen görevler.
11. **Profilim** — kişisel bilgiler, fotoğraf, iletişim, GitHub, portfolyo, şifre değiştirme, tema tercihi.
12. **Eğitimler** — program, takvim, detay, materyaller, soru-cevap, değerlendirme. Eğitmen materyal paylaşır ve gerçekleşen süreyi bildirir.
13. **Yoklama ve Devam** — QR yoklama, oturum bazlı durum, devam oranı, geç katılım, mazeretli/mazeretsiz devamsızlık; yetkililer için manuel yoklama.
14. **Takımım ve Game Jam** — yaratıcı girdiler, takım bilgisi, üyeler, tema, geri sayım, görevler, görev paylaşımı, Devlog, GitHub, destek talepleri. Varsayılan yaratıcı girdi: iki kavram, iki renk, bir cümle (panelden değiştirilebilir). Takım oluşmadan girdiler doldurulabilir; diğerleri göremez, takım kurulunca yalnızca takım içinde paylaşılır.
15. **Oyun Teslimi** — oyun bilgileri, görseller, dosya, GitHub, oynanış, ekip görevleri, taslak, sürüm geçmişi, nihai teslim.
16. **Jüri Değerlendirme** — atanmış oyunlar, dinamik kriterler, puan, ağırlık, yazılı geri bildirim, taslak, onay.
17. **Hakedişlerim** — eğitmenin kendi saatleri, saatlik ücreti, toplam hakediş, ödeme durumu.
18. **Belgelerim** — güncel/geçmiş sertifikalar, PDF indirme.
19. **Duyurular ve Bildirimler** — rol/etkinlik bazlı duyurular, sistem bildirimleri, okunma durumu.

### C. Yönetim paneli (etkinlik seçim alanı; ekranlar seçili etkinliğe göre filtrelenir)
20. **Yönetim Dashboard** — başvuru, kabul, eğitim, yoklama, takım, teslim, jüri, bütçe ve süreç özetleri.
21. **Kullanıcı Yönetimi** — oluşturma, düzenleme, rol atama, etkinlik atama, aktifleştirme/pasifleştirme.
22. **Etkinlik Yönetimi ve Ayarları** — oluşturma, düzenleme, kopyalama, ön izleme, yayınlama, arşivleme. Sekmeler: genel bilgiler, tarihler, görsel tema, başvuru formu, kontenjanlar, değerlendirme kuralları, ekip atamaları, devam koşulları, takım ayarları, yaratıcı girdiler, yarışma, jüri, belge ayarları.
23. **Başvuru ve Aday Yönetimi** — liste, filtre, transkript, GitHub API ve portfolyo değerlendirme, bağımsız organizatör puanları, özel notlar, ağırlıklı sıralama, 2. ve 3. sınıf önceliği, önceki yıllarda reddedilenlerin önceliği, gerekçeli manuel seçim, asil/yedek, kabul e-postası, katılım onayı, yedek daveti. Öncelik kuralları yapılandırılabilir.
24. **Eğitim Yönetimi** — oluşturma, tarih, saat, konum, açıklama, birden fazla eğitmen/yardımcı eğitmen, program değişikliği, gerçekleşen süre onayı.
25. **Yoklama Yönetimi** — oturum bazlı QR, süre, manuel yoklama, düzeltme geçmişi, devam oranı, uyarılar.
26. **Takım ve Game Jam Yönetimi** — eksik girdi takibi, dinamik dağılım kuralları, dengeli rastgele takım oluşturma, ön izleme, yeniden oluşturma, gerekçeli manuel düzenleme, oluşturma geçmişi, yarışma süresi, tema açıklama, destek, ilerleme takibi.
27. **Oyun Teslim Yönetimi** — teslim durumları, oyun bilgileri, sürümler, nihai sürüm kontrolü, yayın onayı.
28. **Jüri ve Sonuç Yönetimi** — jüri atama, kriterler, ilerleme, eksik değerlendirmeler, nihai puanlar, eşitlik kuralları, ödüller, sonuç yayınlama, halk oylaması.
29. **Hakediş ve Ödeme Yönetimi** — kişi/eğitim bazlı tarifeler, gerçekleşen süre onayı, otomatik hesaplama, ödeme durumu/tarihi, açıklama, dışa aktarma. Onaylanmış hakedişler sonraki ücret değişikliklerinden etkilenmez.
30. **Duyuru ve Bildirim Yönetimi** — rol/etkinlik bazlı duyuru, planlı yayın, e-posta şablonları, gönderim geçmişi, başarısız gönderimi tekrar deneme.
31. **Medya Yönetimi** — albüm, fotoğraf/video, bildirilen içerik, yorum moderasyonu, görünürlük.
32. **Sertifika Yönetimi** — etkinlik bazlı şablon, belge türleri, katılım/devam şartına göre oluşturma, PDF, toplu işlem, benzersiz numara, QR, iptal.
33. **Sponsor, Bütçe ve Kaynak Yönetimi** — sponsorlar, nakdi/ayni destek, gelir-gider, kategoriler, eğitmen maliyetleri, ekipman envanteri, takım/çalışma alanı tahsisi, yemek/ikram, organizasyon görevleri.
34. **Raporlar ve İstatistikler** — başvuru, kabul/ret, öğrenci dağılımı, tekrar başvuru, devam, eğitim saatleri, hakediş, takım, teslim, jüri, bütçe, yıllık karşılaştırma. Grafik, tablo, filtre, Excel/CSV ve uygun PDF çıktıları.

## 9. UI/UX

- Modern, özgün, profesyonel, oyun geliştirme etkinliği kimliğine uygun. Her sayfa aynı kartlardan oluşan sıradan dashboard olmamalı.
- **Genel site:** etkinlik odaklı görsel tasarım, güçlü kapak bölümü, etkinlik kartları, tutarlı navigasyon, etkinliğe özel renk/görsel, mobil uyum, dikkat dağıtmayan animasyon.
- **Kullanıcı paneli:** role özel sidebar, aktif etkinlik bilgisi, bildirim alanı, kullanıcı menüsü, işlem odaklı sayfalar, mobilde açılır/kapanır menü.
- **Yönetim paneli:** sade ve profesyonel, etkinlik seçici, arama/filtre, sayfalama, veri tabloları, form doğrulama mesajları, durum etiketleri, sekmeli düzenleme, kritik işlemlerde onay penceresi.
- **Ortak bileşenler:** Button, Input, Select, Dialog, DataTable, Pagination, StatusBadge, EmptyState, LoadingState, ErrorState, PageHeader, FileUpload, ConfirmDialog, EventSelector.
- Gereksiz açıklama metni, tekrar eden istatistik kartları, aşırı animasyon, rastgele dekoratif bileşen yok.
- Açık/koyu tema.
- Arayüz Türkçe; kod, model, değişken ve dosya isimleri İngilizce.
- Türkçe karakter, tarih, saat, para ve sayı biçimleri doğru.
- Erişilebilirlik, kontrast ve klavye kullanımı.

## 10. Temel iş kuralları (backend'de uygulanır)

- Başvuru süresi dışında başvuru yapılamaz.
- Aynı öğrenci aynı etkinliğe mükerrer başvuru yapamaz.
- Eş zamanlı kabullerde kontenjan aşılamaz.
- E-posta gönderimi başarısız olursa başarılı kabul işlemi geri alınmaz.
- Süresi dolan katılım daveti geçersizdir.
- Süresi dolan QR ile yoklama yapılamaz.
- Aynı oturum için mükerrer yoklama yapılamaz.
- Takım kurallarına uymayan dağılımda takım oluşturulamaz.
- Yarışma teması belirlenen tarihten önce yetkisiz kullanıcı tarafından okunamaz.
- Takımdan ayrılanın özel takım erişimi kaldırılır.
- Son teslim tarihinden sonra yetkisiz sürüm değişikliği yapılamaz.
- Jürinin değerlendireceği oyun sürümü kesinleştirilir.
- Jüri başka jürinin puanını değiştiremez.
- Değerlendirme ağırlıkları doğrulanır.
- Onaylanan değerlendirmeler korunur.
- Onaylanan hakedişler geçmişe dönük ücret değişikliklerinden etkilenmez.
- Eğitmen başkasının ücret bilgisini göremez.
- İptal edilen sertifika doğrulamada geçersiz görünür.
- Geçmiş etkinlikler yeni etkinlik ayarlarından etkilenmez.
- Sonuçlar yayın tarihinden önce herkese açık olmaz.
- GitHub API erişilemediğinde başvuru ve temel işlevler çalışmaya devam eder.
- Kritik durum değişikliklerinin denetim kaydı tutulur.

## 11. Dosya ve medya

- Transkript, profil fotoğrafı, materyal, oyun dosyası, ekran görüntüsü, video, sertifika için ortak depolama servisi.
- Büyük dosya içeriği PostgreSQL'de saklanmaz; referans, boyut, tür, sahiplik, görünürlük ve metadata tutulur.
- Özel ve herkese açık dosyalar ayrı yönetilir; transkriptler public klasöründe olmaz.
- Erişimlerde yetki kontrolü; uzantı, MIME, gerçek içerik ve boyut doğrulaması; güvenli dosya adları; zararlı dosya kontrolü ve kota.
- HTML5 oyunlar ana origin'den ayrı, izole ve kısıtlı ortamda çalışır. Yüklenen çalıştırılabilir dosyalar ana sunucuda çalıştırılmaz.
- Yerelde güvenli local storage adaptörü, üretimde S3 uyumlu adaptör.

## 12. E-posta ve arka plan işleri

- E-posta her modülde ayrı yazılmaz; ortak e-posta servisi (başvuru bildirimi, kabul, aktivasyon, şifre sıfırlama, program değişikliği, hatırlatma, duyuru).
- Uzun/zamanlanmış işler HTTP isteğini bekletmez. PostgreSQL tabanlı kalıcı job/outbox ve gerekirse ayrı worker.
- Başarısız işler tekrar denenebilir, gönderim durumları izlenir.
- Zamanlanmış işler yalnızca sayfa ziyaretine bağlı çalışmaz.
- İşler birden fazla kez çalışırsa mükerrer kayıt/gönderim önlenir.

## 13. Güvenlik

Güvenli kimlik doğrulama ve parola saklama; güvenli session yönetimi ve iptali; HTTP-only, Secure, SameSite cookie; rol/etkinlik/sahiplik bazlı erişim kontrolü; SQL injection, XSS, CSRF, IDOR/BOLA koruması; rate limiting; frontend+backend doğrulama; güvenlik başlıkları; üretimde HTTPS; dosya yükleme güvenliği; merkezi hata yönetimi; kritik işlem logları; kişisel veri koruması; veri saklama/silme politikaları.

- Gizli anahtarlar ve bağlantı bilgileri koda yazılmaz; `.env` dosyaları GitHub'a gönderilmez; `.env.example` yalnızca değişken adları ve güvenli örnek değerler içerir.
- Kullanıcıya stack trace, veritabanı hatası veya gizli sistem bilgisi gösterilmez.
- Geliştirme ve testte gerçek öğrenci verisi değil sentetik veri kullanılır.

## 14. Performans ve test

- Listelerde sayfalama, sunucu tarafı filtreleme ve sıralama.
- Görsel optimizasyonu, lazy loading, güvenli önbellek. Kişisel/yetkili veriler ortak public cache'te tutulmaz.
- Testler başarılı senaryoların yanında yetkisiz erişim ve hatalı durumları kapsar. Birim, entegrasyon ve E2E testleri.
- Kritik testler: mükerrer başvuru, eş zamanlı kontenjan kabulü, e-posta hatası, süresi dolmuş QR, başka etkinliğe erişim, yetersiz takım üyesi, erken tema erişimi, teslim süresi, jüri yetkileri, değişmeyen onaylı hakediş, dosya güvenliği, iptal edilmiş sertifika.
- Testler çalıştırılmadan başarılı olduğu iddia edilmez.

## 15. Geliştirme aşamaları

1. **Temel altyapı** — Next.js kurulumu, TypeScript ve kod standartları, PostgreSQL + Prisma, temel modeller, kimlik doğrulama, rol ve etkinlik bazlı yetkilendirme, ortak public/kullanıcı/yönetim layout'ları, kullanıcı yönetimi temeli, etkinlik yönetimi temeli.
2. **Genel web sitesi ve başvurular** — ana sayfa, etkinlik listesi, etkinlik detay, görsel tema yönetimi, başvuru formu, başvuru takibi, aday değerlendirme ve kabul.
3. **Eğitim kampı** — kullanıcı dashboard, profil, eğitim yönetimi, materyaller, yoklama, hakediş ve ödeme.
4. **Game Jam** — yaratıcı girdiler, takım oluşturma, takım çalışma alanı, yarışma süreci, oyun teslimleri.
5. **Değerlendirme ve sonuç** — jüri değerlendirme, sonuç yönetimi, oyun yayınlama, halk oylaması.
6. **Tamamlayıcı modüller** — duyurular/bildirimler, medya ve galeri, sertifikalar, sponsorlar, bütçe ve kaynak, raporlar, etkinlik arşivi. (Bildirim ve dosya altyapısı ilgili modüller ihtiyaç duyduğunda geliştirilir, sona ertelenmez.)
7. **Test ve canlıya alma** — güvenlik, performans ve entegrasyon testleri, teknik dokümantasyon, ER diyagramı, yetki matrisi, API dokümantasyonu, tehdit analizi, yedekleme/geri yükleme, HTTPS ile canlıya alma.

Demo için en az üç sentetik etkinlik: (1) başvuruları açık, (2) eğitim veya yarışma aşamasında, (3) tamamlanmış ve arşivlenmiş.

## 16. Çalışma kuralı

- Her aşama sonunda: oluşturulan dosyalar, çalışan özellikler, veritabanı modelleri, teknik kararlar, çalıştırılan testler ve sonuçları, eksik kalanlar, çalıştırma komutları açıklanır.
- **Proje sahibinin onayı olmadan bir sonraki aşamaya geçilmez.**
- PostgreSQL bağlantısı, ortam değişkenleri veya servisler hazır değilse açıkça belirtilir; güvenlik kontrolleri kapatılarak veya sahte veritabanı bağlantısıyla sorun gizlenmez.


### 03 — Başvuru akışı açıklaması (8 Aralık 2026)

Form, hesap veya ön doğrulama olmadan açılır. Backend doğrulaması sonrası geçici kayıt ve özel transkript oluşturulur; süreli tek kullanımlık kodla e-posta doğrulandığında kesin başvuruya dönüşür. Doğrulanmamış kayıt değerlendirmeye alınmaz, kontenjan ayırmaz. Kodlar güvenli üretilir ve anahtarlı özetle saklanır; yanlış deneme, yeniden gönderim ve süre sınırları sunucudadır. Geçici kayıt ve dosyası 24 saat sonra temizlenir; kesinleşmiş başvurular korunur. E-posta hatası kaydı silmez. Güvenli takip bağlantısı ve başvuru numarası doğrulama sonrası verilir. Öğrencilik ayrıca organizatörce belge üzerinden kontrol edilir; OBS yoktur. Hesap kabul aşamasında oluşturulacaktır.
