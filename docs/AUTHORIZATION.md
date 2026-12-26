# Yetki matrisi

Yetki üç seviyede, her zaman sunucuda kontrol edilir (`src/lib/authorization.ts` ve modüllerin `service.ts`/`queries.ts` dosyaları):

1. **Global rol** (`user_roles`): yalnızca `SYSTEM_ADMIN`. Tüm etkinliklerde yetkilidir.
2. **Etkinlik rolü** (`event_memberships`): `ORGANIZER`, `INSTRUCTOR`, `ASSISTANT_INSTRUCTOR`, `JURY`, `PARTICIPANT`. Aynı kişi farklı etkinliklerde farklı rollere sahip olabilir.
3. **Kaynak sahipliği ve atama**: kendi başvurusu, kendi takımı (aktif üyelik), kendisine atanmış eğitim veya oyun, kendi hakedişi.

`APPLICANT` hesap gerektirmez: başvuru sahibi, başvuruyu gönderdiği tarayıcıda açılan ya da e-postasına gelen kişisel takip bağlantısıyla açılan 24 saatlik oturumla yalnızca kendi başvurusunu görür. `VISITOR` oturumu olmayan kişidir.

Yetkisiz kayıt isteğinde kaydın varlığı sızdırılmaz; "bulunamadı" (404) döner. Menü gizleme yalnızca görünüm içindir. Bu matristeki kuralların testleri: `tests/integration/authorization.test.ts`, her modülün entegrasyon testi ve `tests/e2e/auth-and-access.spec.ts`.

✓ izinli · ○ yalnızca kendi kaydı / kendisine atanmış · – izin yok. "Org." = o etkinliğin organizatörü.

## Yönetim

| İşlem | Sistem yön. | Org. | Eğitmen | Yrd. eğitmen | Jüri | Katılımcı | Ziyaretçi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Yönetim paneli | ✓ | ✓ (yalnızca kendi etkinlikleri) | – | – | – | – | – |
| Kullanıcı oluşturma, düzenleme, pasifleştirme, sistem yöneticisi rolü | ✓ | – | – | – | – | – | – |
| Etkinlik oluşturma ve kopyalama | ✓ | – | – | – | – | – | – |
| Etkinlik bilgisi, tarih, tema ve görselleri, ayar, SSS | ✓ | ✓ | – | – | – | – | – |
| Yayınlama ve arşivleme (arşivden çıkarma yalnızca sistem yön.) | ✓ | ✓ | – | – | – | – | – |
| Aşama ilerletme / geri alma | ✓ / ✓ | ✓ / – | – | – | – | – | – |
| Ekip ataması (eğitmen, jüri, katılımcı) / organizatör ataması | ✓ / ✓ | ✓ / – | – | – | – | – | – |
| E-posta şablonları, gönderim kuyruğu, başarısızları yeniden deneme | ✓ | – | – | – | – | – | – |
| Denetim kaydını görme (`/admin/audit`) | ✓ | – | – | – | – | – | – |
| Ekipman envanteri (etkinlikler arası) | ✓ | – | – | – | – | – | – |
| Raporlar, Excel/CSV/PDF dışa aktarma | ✓ | ✓ | – | – | – | – | – |
| Yıllık karşılaştırma | ✓ (tüm etkinlikler) | ✓ (yalnızca kendi etkinlikleri) | – | – | – | – | – |

## Başvuru ve kabul

| İşlem | Sistem yön. | Org. | Eğitmen | Jüri | Katılımcı / başvuru sahibi | Ziyaretçi |
| --- | --- | --- | --- | --- | --- | --- |
| Başvuru yapma ve güncelleme (dönem açıkken) | – | – | – | – | ○ (kendi başvuru oturumu) | yeni başvuru: herkes; güncelleme: başvuru oturumu |
| Başvuru durumu ve davete yanıt | – | – | – | – | ○ | – |
| Başvuru listesi, transkript indirme, öğrencilik kontrolü | ✓ | ✓ | – | – | – | – |
| Puanlama (her organizatör kendi puanı), sıralama, manuel karar, sonuç yayını, yedek daveti | ✓ | ✓ | – | – | – | – |

## Eğitim, yoklama, hakediş

| İşlem | Sistem yön. | Org. | Eğitmen | Yrd. eğitmen | Katılımcı |
| --- | --- | --- | --- | --- | --- |
| Eğitim oluşturma, değiştirme, iptal | ✓ | ✓ | – | – | – |
| Eğitimi görme, materyal | ✓ | ✓ | ○ atandığı | ○ atandığı | ✓ (katılımcısı olduğu etkinlik) |
| Materyal (dosya/bağlantı) ekleme, soru yanıtlama, QR açma/kapama, manuel yoklama | ✓ | ✓ | ○ atandığı | ○ atandığı | – |
| QR ile yoklamaya katılma | – | – | – | – | ○ |
| Gerçekleşen süreyi bildirme | – | – | ○ | ○ | – |
| Ücret tarifesi, süre onayı, ödeme durumu, dışa aktarma | ✓ | ✓ | – | – | – |
| Hakediş görme | ✓ | ✓ | ○ yalnızca kendi | ○ yalnızca kendi | – |

## Takım, yarışma, oyun, jüri

| İşlem | Sistem yön. | Org. | Eğitmen | Jüri | Katılımcı | Ziyaretçi |
| --- | --- | --- | --- | --- | --- | --- |
| Yaratıcı girdi doldurma (süre içinde) | – | – | – | – | ○ | – |
| Başkasının girdisini görme | ✓ | ✓ | – | – | ○ takım yayınlandıktan sonra yalnızca takım arkadaşları | – |
| Takım oluşturma, kesinleştirme, yayınlama, üye değişikliği | ✓ | ✓ | – | – | – | – |
| Takım alanı (görev, Devlog, destek talebi) | ✓ | ✓ | ○ destek talebine yanıt | – | ○ aktif üyesi olduğu takım | – |
| Yarışma temasını açıklanmadan önce görme | ✓ | ✓ | – | – | – | – |
| Oyun yükleme ve nihai teslim (son tarihe kadar) | – | – | – | – | ○ takım üyesi | – |
| Nihai sürümü gerekçeyle değiştirme, yayın onayı | ✓ | ✓ | – | – | – | – |
| Jüri ataması, ölçüt, ödül, sonuç yayını | ✓ | ✓ | – | – | – | – |
| Puanlama | – | – | – | ○ yalnızca atandığı oyun, kendi değerlendirmesi | – | – |
| Halk oyu | – | – | – | – | ✓ (kendi takımının oyununa değil; kişi başı tek oy) | – |
| Yayınlanmış oyunu görme ve oynatma | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

## Duyuru, medya, sertifika, sponsor ve kaynak

| İşlem | Sistem yön. | Org. | Katılımcı / ekip | Ziyaretçi |
| --- | --- | --- | --- | --- |
| Duyuru oluşturma, zamanlama, yayınlama | ✓ | ✓ | – | – |
| Duyuru görme | ✓ | ✓ | hedef kitleye göre | herkese açık olanlar |
| Medya yükleme | ✓ | ✓ | ○ (onaydan sonra yayında) | – |
| Medya onayı, yorum gizleme, bildirim çözme | ✓ | ✓ | – | – |
| Beğeni, yorum, içerik bildirimi | ✓ | ✓ | ✓ | – |
| Sertifika şablonu, toplu oluşturma, iptal | ✓ | ✓ | – | – |
| Kendi belgesini indirme | – | – | ○ | – |
| Belge doğrulama | ✓ | ✓ | ✓ | ✓ |
| Sponsor, bütçe, çalışma alanı, ikram, organizasyon görevi | ✓ | ✓ | takım kendi çalışma alanını ve ekipmanını görür | yalnızca yayınlanmış sponsor adı/logosu |

## Arşivlenmiş etkinlik

Arşivlenmiş etkinlikte hiçbir rol kayıt değiştiremez (etkinlik satırı kilitlenerek kontrol edilir). Tek istisna, ödünç verilen ekipmanın iade alınmasıdır. Herkese açık arşiv sayfası yalnızca istatistik, takım adları, yayınlanmış oyunlar ve sonuçları gösterir. Kişi adı olarak yalnızca görünürlüğü açılmış ekip ve jüri üyeleri yer alır; jüri adları sonuçlar yayınlanmadan görünmez.

Herkes yalnızca kendi açık oturumlarını görür ve kapatır (`/profile`).
