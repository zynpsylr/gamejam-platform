-- AlterTable
ALTER TABLE "game_versions" ADD COLUMN     "externalUrl" TEXT,
ALTER COLUMN "entryPath" DROP NOT NULL,
ALTER COLUMN "fileCount" SET DEFAULT 0,
ALTER COLUMN "totalBytes" SET DEFAULT 0,
ALTER COLUMN "archiveBytes" SET DEFAULT 0,
ALTER COLUMN "checksum" DROP NOT NULL;

-- Sürümün tek kaynağı vardır: dosyaları olan yüklenmiş derleme ya da harici sayfa.
ALTER TABLE "game_versions" DROP CONSTRAINT "game_versions_positive";
ALTER TABLE "game_versions" ADD CONSTRAINT "game_versions_one_source" CHECK (
  ("entryPath" IS NOT NULL AND "checksum" IS NOT NULL AND "externalUrl" IS NULL AND "number" > 0 AND "fileCount" > 0 AND "totalBytes" > 0 AND "archiveBytes" > 0)
  OR ("entryPath" IS NULL AND "checksum" IS NULL AND "externalUrl" IS NOT NULL AND "externalUrl" LIKE 'https://%' AND "number" > 0 AND "fileCount" = 0 AND "totalBytes" = 0 AND "archiveBytes" = 0)
);
