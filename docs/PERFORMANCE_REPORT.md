# Performans ve eşzamanlılık raporu

Ölçüm: 26 Aralık 2026, `npm run test:perf` (`tests/performance/run.ts`). Sayılar gerçek koşunun çıktısıdır.

## Yöntem

- Üretim derlemesi (`next start`, tek süreç), PostgreSQL 16, Node 22. Sunucu, veritabanı ve yük üreten betik **aynı 4 çekirdekli makinede** çalıştı; ayrı sunucuda sonuç farklı olur.
- Veri: normal demo verisine ek olarak 5.000 başvuru, 20 geçmiş etkinlik ve 300 yayınlanmış oyun (tamamı sentetik).
- Sayfa başına 200 istek, aynı anda 20 istek. Süre, akışla gelen bölümler dahil yanıtın tamamı okununcaya kadar geçen zamandır. Yanıtta beklenen metin yoksa hata sayılır.

## Sonuç

| Sayfa | Ortanca (ms) | p95 (ms) | En yavaş (ms) | İstek/sn | Yanıt (KB) | Hata |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ana sayfa | 390 | 881 | 1127 | 43 | 139 | 0 |
| Etkinlik listesi | 261 | 604 | 679 | 66 | 99 | 0 |
| Arşiv etkinlik sayfası | 442 | 504 | 514 | 45 | 148 | 0 |
| Oyun galerisi (300+ oyun) | 309 | 699 | 783 | 52 | 191 | 0 |
| Oyun galerisi, tür filtresi ve 5. sayfa | 346 | 661 | 764 | 51 | 207 | 0 |
| Başvuru yönetimi (5000+ başvuru) | 473 | 721 | 905 | 41 | 134 | 0 |
| Başvuru arama | 460 | 512 | 583 | 43 | 104 | 0 |
| Aday sıralaması | 2386 | 2685 | 2784 | 8 | 929 | 0 |
| Etkinlik raporu | 2180 | 2485 | 2640 | 9 | 77 | 0 |

Aday sıralaması ve etkinlik raporu her istekte 5.000 başvurunun tamamını hesaplar. İkisi de yalnızca organizatöre açıktır ve 20 organizatörün aynı anda açması beklenmez.

## Ölçümle bulunan ve düzeltilen sorunlar

| Sayfa | Önce (ortanca) | Sonra | Neden ve çözüm |
| --- | ---: | ---: | --- |
| Etkinlik raporu | 9898 ms | 2180 ms | Günlük başvuru grafiği her tarih için yeni bir saat dilimi biçimlendiricisi kuruyordu; artık bir kez kurulur (`src/utils/datetime.ts`). Önceki sayı 60 istekle ölçüldü. |
| Aday sıralaması | 9969 ms, 10,6 MB yanıt | 2386 ms, 0,9 MB | 5.000 satırın tamamı çiziliyordu. Kategori başına ilk 200 aday çizilir ve toplam sayı yazılır; sıralama, sonuç yayını ve dışa aktarma bütün adayları kapsamayı sürdürür. |

## Eş zamanlı işlemler

Gerçek veritabanında, aynı anda başlatılan işlemlerle test edilir:

| İşlem | Beklenen | Test |
| --- | --- | --- |
| Aynı öğrencinin iki eş zamanlı başvurusu | Tek kayıt | `applications.test.ts` |
| Son kontenjana eş zamanlı kabul ve yedek daveti | Kontenjan aşılmaz | `admissions.test.ts` |
| Bir takımdan dört eş zamanlı oyun yükleme ve teslim | Sürüm numarası tekrarlanmaz, tek nihai sürüm | `games.test.ts` |
| 12 kişinin eş zamanlı oyu, bir kişinin 3 eş zamanlı oyu | Kişi başına tek oy | `acceptance.test.ts` #24 |
| Aynı ekipmanın eş zamanlı tahsisi | Stok aşılmaz | `resources.test.ts` |
| Medya kotasının eş zamanlı yüklemeyle aşılması | Kota aşılmaz | `media.test.ts` |

## Tekrarlama

```bash
npm run build
npm run test:perf        # .env.test veritabanını boşaltıp doldurur (yalnızca adı _test ile biten)
```
