-- CreateEnum
CREATE TYPE "GamePublishStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'HIDDEN');

-- CreateTable
CREATE TABLE "games" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "description" TEXT,
    "engine" TEXT,
    "technologies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "controls" TEXT,
    "githubUrl" TEXT,
    "videoUrl" TEXT,
    "downloadUrl" TEXT,
    "coverKey" TEXT,
    "finalVersionId" UUID,
    "submittedAt" TIMESTAMPTZ(3),
    "submittedById" UUID,
    "publishStatus" "GamePublishStatus" NOT NULL DEFAULT 'PENDING',
    "publishNote" TEXT,
    "publishedAt" TIMESTAMPTZ(3),
    "reviewedById" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "games_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_versions" (
    "id" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "notes" TEXT,
    "entryPath" TEXT NOT NULL,
    "fileCount" INTEGER NOT NULL,
    "totalBytes" INTEGER NOT NULL,
    "archiveBytes" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_screenshots" (
    "id" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "storageKey" TEXT NOT NULL,
    "caption" TEXT,
    "position" INTEGER NOT NULL,
    "removedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_screenshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "games_teamId_key" ON "games"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "games_finalVersionId_key" ON "games"("finalVersionId");

-- CreateIndex
CREATE INDEX "games_eventId_publishStatus_idx" ON "games"("eventId", "publishStatus");

-- CreateIndex
CREATE UNIQUE INDEX "game_versions_gameId_number_key" ON "game_versions"("gameId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "game_screenshots_storageKey_key" ON "game_screenshots"("storageKey");

-- CreateIndex
CREATE INDEX "game_screenshots_gameId_position_idx" ON "game_screenshots"("gameId", "position");

-- AddForeignKey
ALTER TABLE "games" ADD CONSTRAINT "games_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "games" ADD CONSTRAINT "games_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "games" ADD CONSTRAINT "games_finalVersionId_fkey" FOREIGN KEY ("finalVersionId") REFERENCES "game_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "games" ADD CONSTRAINT "games_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "games" ADD CONSTRAINT "games_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_versions" ADD CONSTRAINT "game_versions_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_versions" ADD CONSTRAINT "game_versions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_screenshots" ADD CONSTRAINT "game_screenshots_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Bağlantılar yalnızca https olabilir; sayılar pozitif.
ALTER TABLE "games" ADD CONSTRAINT "games_urls_https" CHECK (
  ("githubUrl" IS NULL OR "githubUrl" LIKE 'https://%') AND
  ("videoUrl" IS NULL OR "videoUrl" LIKE 'https://%') AND
  ("downloadUrl" IS NULL OR "downloadUrl" LIKE 'https://%'));
ALTER TABLE "games" ADD CONSTRAINT "games_submitted_has_final" CHECK ("submittedAt" IS NULL OR "finalVersionId" IS NOT NULL);
ALTER TABLE "game_versions" ADD CONSTRAINT "game_versions_positive" CHECK ("number" > 0 AND "fileCount" > 0 AND "totalBytes" > 0 AND "archiveBytes" > 0);
