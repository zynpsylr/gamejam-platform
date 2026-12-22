-- CreateEnum
CREATE TYPE "MediaVisibility" AS ENUM ('PUBLIC', 'MEMBERS');

-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "MediaReportStatus" AS ENUM ('OPEN', 'RESOLVED', 'DISMISSED');

-- CreateTable
CREATE TABLE "media_albums" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "visibility" "MediaVisibility" NOT NULL DEFAULT 'PUBLIC',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "media_albums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_items" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "albumId" UUID,
    "uploaderId" UUID,
    "storageKey" TEXT,
    "videoUrl" TEXT,
    "caption" TEXT,
    "visibility" "MediaVisibility" NOT NULL DEFAULT 'PUBLIC',
    "status" "MediaStatus" NOT NULL DEFAULT 'PENDING',
    "showOnWall" BOOLEAN NOT NULL DEFAULT true,
    "moderatedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "media_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_tags" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_likes" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_comments" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "authorId" UUID,
    "body" TEXT NOT NULL,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_reports" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "commentId" UUID,
    "reporterId" UUID,
    "reason" TEXT NOT NULL,
    "status" "MediaReportStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedById" UUID,
    "resolution" TEXT,
    "resolvedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "media_albums_eventId_sortOrder_idx" ON "media_albums"("eventId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "media_items_storageKey_key" ON "media_items"("storageKey");

-- CreateIndex
CREATE INDEX "media_items_eventId_status_createdAt_idx" ON "media_items"("eventId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "media_tags_itemId_userId_key" ON "media_tags"("itemId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "media_likes_itemId_userId_key" ON "media_likes"("itemId", "userId");

-- CreateIndex
CREATE INDEX "media_comments_itemId_createdAt_idx" ON "media_comments"("itemId", "createdAt");

-- CreateIndex
CREATE INDEX "media_reports_status_createdAt_idx" ON "media_reports"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "media_albums" ADD CONSTRAINT "media_albums_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "media_albums"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_tags" ADD CONSTRAINT "media_tags_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "media_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_tags" ADD CONSTRAINT "media_tags_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_likes" ADD CONSTRAINT "media_likes_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "media_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_likes" ADD CONSTRAINT "media_likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_comments" ADD CONSTRAINT "media_comments_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "media_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_comments" ADD CONSTRAINT "media_comments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_reports" ADD CONSTRAINT "media_reports_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "media_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_reports" ADD CONSTRAINT "media_reports_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "media_comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_reports" ADD CONSTRAINT "media_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_reports" ADD CONSTRAINT "media_reports_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "media_items" ADD CONSTRAINT "media_items_one_source" CHECK (("storageKey" IS NULL) <> ("videoUrl" IS NULL));
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_video_https" CHECK ("videoUrl" IS NULL OR "videoUrl" LIKE 'https://%');
-- Bir kullanıcı aynı içeriği (veya yorumu) bir kez açık olarak bildirebilir.
CREATE UNIQUE INDEX "media_reports_open_key" ON "media_reports" ("itemId", COALESCE("commentId", '00000000-0000-0000-0000-000000000000'::uuid), "reporterId") WHERE "status" = 'OPEN';
