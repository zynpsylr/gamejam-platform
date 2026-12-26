/*
  Warnings:

  - A unique constraint covering the columns `[storageKey]` on the table `training_materials` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "anonymizedAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "training_materials" ADD COLUMN     "mimeType" TEXT,
ADD COLUMN     "originalName" TEXT,
ADD COLUMN     "size" INTEGER,
ADD COLUMN     "storageKey" TEXT,
ALTER COLUMN "url" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "training_materials_storageKey_key" ON "training_materials"("storageKey");

-- Materyal tam olarak bir kaynağa sahiptir: https bağlantısı ya da dosya bilgileri eksiksiz bir yükleme.
ALTER TABLE "training_materials" ADD CONSTRAINT "training_materials_source_check" CHECK (
  ("url" IS NOT NULL AND "storageKey" IS NULL)
  OR ("url" IS NULL AND "storageKey" IS NOT NULL AND "originalName" IS NOT NULL AND "mimeType" IS NOT NULL AND "size" > 0)
);
