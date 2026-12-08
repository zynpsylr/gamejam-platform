# CLAUDE.md — Proje bağlamı

Bu dosya, bu projede çalışan yapay zekâ asistanları ve geliştiriciler için kısa yönergedir.

@AGENTS.md

## Proje

Balıkesir Üniversitesi Oyun Geliştirme Kampı ve Game Jam yönetim platformu. Çok etkinlikli, yıllarca kullanılacak, gerçek veritabanıyla çalışan bir uygulama.

- Ana gereksinimler: `docs/REQUIREMENTS.md` (tek doğruluk kaynağı)
- Mimari ve kararlar: `docs/ARCHITECTURE.md`
- Aşamalar ve durum: `docs/DEVELOPMENT_PLAN.md`
- Görsel kimlik ve arayüz kuralları: `docs/DESIGN_SYSTEM.md` (her arayüz işinden önce okunur)

## Çalışma kuralları

1. **Aşama aşama ilerle.** Yalnızca `DEVELOPMENT_PLAN.md`'de aktif olan aşama üzerinde çalış. Bir aşama bitince rapor ver ve **proje sahibinin onayı olmadan sonraki aşamaya geçme.**
2. Henüz gerekmeyen tablo, modül, dosya veya paket ekleme. Boş klasör/dosya oluşturma.
3. Sahte API, çalışmayan buton, yapay başarı mesajı yok. Her özellik gerçek veritabanı üzerinden çalışır.
4. Testleri çalıştırmadan başarılı olduklarını söyleme. Güvenlik kontrollerini kapatarak sorun çözme.
5. Mimari bir karar değişirse `docs/ARCHITECTURE.md`'yi, aşama durumu değişirse `docs/DEVELOPMENT_PLAN.md`'yi güncelle.

## Kod kuralları

- Arayüz: renk, tipografi, piksel dili, maskot ve etkinlik teması kuralları `docs/DESIGN_SYSTEM.md`'dedir. Bileşenlerde sabit hex yok, yalnızca tokenlar. Referans siteler yalnızca ilhamdır, kopyalanmaz.
- Kod, model, değişken, dosya ve URL isimleri **İngilizce**; kullanıcı arayüzü metinleri **Türkçe**.
- Katmanlar (`src/modules/<modül>/`):
  - `schemas.ts` — Zod şemaları (form + sunucu ortak)
  - `queries.ts` — okuma sorguları (`import "server-only"`)
  - `service.ts` — iş kuralları, transaction, audit log; yetki kontrolünü kendisi yapar
  - `actions.ts` — `"use server"`; doğrula → servisi çağır → `ActionResult` dön
- Sayfalar ve bileşenler Prisma'yı **doğrudan import etmez**.
- Yetki: `src/lib/authorization.ts`. Menü gizlemek yetki değildir; her action/sorgu sunucuda kontrol eder. Yetkisiz kayıt erişiminde "bulunamadı" döndür.
- Hatalar: `src/lib/errors.ts` (`AppError` alt sınıfları). Kullanıcıya stack trace/DB hatası gösterme.
- Tarihler UTC saklanır; gösterim ve `datetime-local` dönüşümü `src/utils/format.ts` / `src/utils/datetime.ts` (Europe/Istanbul).
- Para: Prisma `Decimal`. Kalıcı kayıtlar silinmez, pasifleştirilir/arşivlenir.
- Kritik durum değişiklikleri aynı transaction içinde `AuditLog`'a yazılır (`src/modules/audit/service.ts`).
- Next.js 16 Cache Components açık: oturum/cookie okuyan bileşenler `<Suspense>` içinde olmalı; kişisel veri `use cache` ile önbelleğe alınmaz.
- Ortam değişkenleri yalnızca `src/lib/env.ts` üzerinden okunur. Gizli bilgi koda yazılmaz.

## Komutlar

```bash
npm run dev            # geliştirme sunucusu
npm run typecheck      # tsc --noEmit
npm run lint           # eslint
npm run test           # vitest (birim + entegrasyon, .env.test veritabanı)
npm run test:e2e       # playwright
npm run build          # üretim derlemesi
npm run db:migrate     # prisma migrate dev
npm run db:seed        # sentetik demo verisi
```

Şema değişiklikleri yalnızca `prisma migrate dev --name <ad>` ile yapılır.
