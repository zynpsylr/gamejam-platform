-- CreateTable
CREATE TABLE "media_team_tags" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_team_tags_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "media_team_tags_teamId_idx" ON "media_team_tags"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "media_team_tags_itemId_teamId_key" ON "media_team_tags"("itemId", "teamId");

-- AddForeignKey
ALTER TABLE "media_team_tags" ADD CONSTRAINT "media_team_tags_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "media_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_team_tags" ADD CONSTRAINT "media_team_tags_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
