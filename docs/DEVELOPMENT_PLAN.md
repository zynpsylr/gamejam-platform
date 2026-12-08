# Geliştirme Planı

Durum işaretleri: ✅ tamamlandı · 🔄 devam ediyor · ⏳ bekliyor (onay bekleniyor)

> Kural: Her aşama sonunda rapor verilir ve **proje sahibinin onayı olmadan bir sonraki aşamaya geçilmez.**

## Aşama 1 — Temel altyapı ✅ (onay bekliyor)

| # | İş | Durum |
|---|---|---|
| 1.1 | Next.js 16 + TypeScript + Tailwind 4 kurulumu, ESLint | ✅ |
| 1.2 | `CLAUDE.md`, `docs/` belgeleri | ✅ |
| 1.3 | Ortak UI bileşenleri (shadcn/ui kalıbı) | ✅ |
| 1.4 | PostgreSQL + Prisma 7, ilk migration, güvenli seed (3 sentetik etkinlik) | ✅ |
| 1.5 | Better Auth: giriş, çıkış, şifre unutma/sıfırlama, hesap aktivasyonu | ✅ |
| 1.6 | Yetkilendirme: global rol, etkinlik rolü, kaynak sahipliği | ✅ |
| 1.7 | Public / panel / yönetim layout'ları, açık-koyu tema | ✅ |
| 1.8 | Kullanıcı yönetimi: liste (arama, sayfalama), oluştur, düzenle, global rol, pasifleştir, aktivasyon e-postası | ✅ |
| 1.9 | Etkinlik yönetimi: liste, oluştur, düzenle (sekmeler), kopyala, yayın durumu, aşama geçişi, SSS, tema, ekip ataması | ✅ |
| 1.10 | Testler: birim (yaşam döngüsü, tarih), entegrasyon (yetki, servisler, gerçek DB), E2E (giriş, yetki) | ✅ |
| 1.11 | README, build/type-check/lint/test | ✅ |

Faz 1'de **bilinçli olarak yapılmayanlar:** herkese açık etkinlik detay sayfaları, başvuru, dosya yükleme (logo/kapak şimdilik https URL), kalıcı e-posta kuyruğu (outbox), profil sayfası, FileUpload bileşeni.

Faz 1 notları:
- Yetkisiz kayıt adresinde 404 ekranı gösterilir; sayfalar akış (streaming) ile gönderildiği için HTTP durum kodu 200 kalabilir (veri sızmaz, E2E ile doğrulandı).
- CSP şimdilik `'unsafe-inline'` içeriyor; nonce tabanlı CSP Aşama 7'de.

## Aşama 2 — Genel web sitesi ve başvurular ⏳

Hazırlık: ✅ `docs/DESIGN_SYSTEM.md` (Retro Pixel Art + Modern Gaming UI, 2026 paleti, maskot kuralları, etkinlik teması genişleme planı). Ana sayfa ayrıntılı gereksinimleri bekleniyor.

### Aşama 2.1 — Ortak tasarım sistemi ve public layout ✅ (onay bekliyor)

| İş | Durum |
|---|---|
| Design token'ları (renk, radius, tipografi, spacing), koyu varsayılan + açık tema, tercih kalıcılığı | ✅ |
| Pixelify Sans + Instrument Sans, Türkçe glif kontrolü | ✅ |
| BrandLogo, geçici Mascot, Container, SectionHeader, Card, Button `pixel` varyantı | ✅ |
| Public header (aktif sayfa, oturuma göre menü), mobil menü | ✅ |
| Public footer (dinamik yıl, doğrulanmamış bilgi yok) | ✅ |
| E2E: menü, tema kalıcılığı, oturum durumu, mobil menü, footer | ✅ |

### Aşama 2.2 — Etkinlik bazlı dinamik tema ⏳
- `EventTheme` genişlemesi + `EventSection` tablosu, `EventThemeScope`, kontrast doğrulaması

### Sonraki

- Ana sayfa (aktif etkinlik seçimi, geri sayım, SSS, ekip), etkinlik listesi/arşiv, etkinlik detay
- Etkinlik teması (EventTheme → CSS değişkenleri), logo/kapak yükleme → **dosya depolama altyapısı** (local + S3 adaptörü, `StoredFile` tablosu)
- **E-posta outbox + worker** (`BackgroundJob`, `EmailLog`)
- Faculty, Department, ApplicationFormField, Application, ApplicationAnswer
- Başvuru formu (dinamik alanlar, transkript yükleme, e-posta doğrulama, mükerrer başvuru engeli — unique(eventId, studentNumber) ve unique(eventId, email))
- Başvuru takibi (e-posta ile güvenli bağlantı)
- ApplicationCriterion, ApplicationReview, Admission; ağırlıklı sıralama, öncelik kuralları, asil/yedek, kontenjan kontrolü (transaction + satır kilidi), katılım daveti son tarihi

## Aşama 3 — Eğitim kampı ⏳

Kullanıcı dashboard'unun genişletilmesi, profil, Training/TrainingInstructor/TrainingMaterial/soru-cevap/geri bildirim, AttendanceSession (QR, süre), Attendance (unique(sessionId, userId)), AttendanceHistory, InstructorRate, TrainingDurationApproval, InstructorPayment (Decimal, onay anında ücret dondurma).

## Aşama 4 — Game Jam ⏳

CreativeInputField/CreativeInput, Team/TeamMember (etkinlik başına tek aktif takım kısıtı), TeamGenerationHistory, takım çalışma alanı (görev, Devlog, destek), GameJam (tema yayın zamanı), Game/GameSubmission/GameAsset (sürüm, son teslim kilidi, izole HTML5 origin).

## Aşama 5 — Değerlendirme ve sonuç ⏳

JuryAssignment, EvaluationCriterion (ağırlık toplamı doğrulaması), Evaluation/EvaluationScore (unique(juryId, gameId), onay sonrası kilit), Award, sonuç yayın tarihi, PublicVote (mükerrer oy engeli).

## Aşama 6 — Tamamlayıcı modüller ⏳

Duyuru/bildirim, medya/galeri, sertifika (benzersiz numara, QR, iptal), sponsor, bütçe/kaynak, raporlar (Recharts, CSV/Excel), arşiv.

## Aşama 7 — Test ve canlıya alma ⏳

Güvenlik ve performans testleri, ER diyagramı, yetki matrisi, API dokümantasyonu, tehdit analizi, yedekleme/geri yükleme, HTTPS ile yayın.
