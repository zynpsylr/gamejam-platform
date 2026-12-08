-- CreateEnum
CREATE TYPE "EventDisplayFont" AS ENUM ('PIXELIFY_SANS', 'JERSEY_10', 'TINY_5');

-- AlterTable
ALTER TABLE "event_memberships" ADD COLUMN     "isPublic" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "event_themes" ADD COLUMN     "backgroundColor" TEXT NOT NULL DEFAULT '#07152F',
ADD COLUMN     "displayFont" "EventDisplayFont" NOT NULL DEFAULT 'PIXELIFY_SANS',
ADD COLUMN     "mascotImageUrl" TEXT,
ADD COLUMN     "secondaryColor" TEXT NOT NULL DEFAULT '#0957B8',
ADD COLUMN     "surfaceColor" TEXT NOT NULL DEFAULT '#0C2850',
ADD COLUMN     "textColor" TEXT NOT NULL DEFAULT '#F4F8FF',
ALTER COLUMN "primaryColor" SET DEFAULT '#12DDE3',
ALTER COLUMN "accentColor" SET DEFAULT '#A3F34B';

-- Yeni renk alanları da #RRGGBB biçiminde olmalı (mevcut event_themes_color_check ile aynı kural).
-- Var olan satırlar varsayılan 2026 paletini alır; primary/accent değerleri değişmez, geçmiş etkinlikler korunur.
ALTER TABLE "event_themes" ADD CONSTRAINT "event_themes_extended_color_check"
  CHECK (
    "secondaryColor" ~ '^#[0-9a-fA-F]{6}$'
    AND "backgroundColor" ~ '^#[0-9a-fA-F]{6}$'
    AND "surfaceColor" ~ '^#[0-9a-fA-F]{6}$'
    AND "textColor" ~ '^#[0-9a-fA-F]{6}$'
  );

-- Görsel adresleri yalnızca https olabilir (uygulama katmanındaki doğrulamanın veritabanı karşılığı).
ALTER TABLE "event_themes" ADD CONSTRAINT "event_themes_mascot_url_check"
  CHECK ("mascotImageUrl" IS NULL OR "mascotImageUrl" ~ '^https://');
