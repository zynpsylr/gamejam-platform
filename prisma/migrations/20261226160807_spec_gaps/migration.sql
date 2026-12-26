-- AlterTable
ALTER TABLE "event_settings" ADD COLUMN     "mediaQuotaMb" INTEGER NOT NULL DEFAULT 2048;

-- AlterTable
ALTER TABLE "event_themes" ADD COLUMN     "homeSections" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "resultsScheduled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "games" ADD COLUMN     "genre" TEXT;

-- AlterTable
ALTER TABLE "media_items" ADD COLUMN     "sizeBytes" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "team_members" ADD COLUMN     "gameRole" TEXT;

-- Kota pozitif, dosya boyutu negatif olamaz.
ALTER TABLE "event_settings" ADD CONSTRAINT "event_settings_media_quota_check" CHECK ("mediaQuotaMb" BETWEEN 1 AND 1000000);
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_size_check" CHECK ("sizeBytes" >= 0);
-- Sonuç yayını yalnızca açıklanma tarihi belliyken planlanabilir.
ALTER TABLE "events" ADD CONSTRAINT "events_results_scheduled_check" CHECK (NOT "resultsScheduled" OR "resultsAt" IS NOT NULL);
