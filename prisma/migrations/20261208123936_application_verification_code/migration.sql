-- CreateTable
CREATE TABLE "pending_applications" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "sessionHash" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "codeExpiresAt" TIMESTAMPTZ(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sendCount" INTEGER NOT NULL DEFAULT 1,
    "lastSentAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pending_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pending_applications_storageKey_key" ON "pending_applications"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "pending_applications_sessionHash_key" ON "pending_applications"("sessionHash");

-- CreateIndex
CREATE INDEX "pending_applications_expiresAt_idx" ON "pending_applications"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "pending_applications_eventId_email_key" ON "pending_applications"("eventId", "email");

-- AddForeignKey
ALTER TABLE "pending_applications" ADD CONSTRAINT "pending_applications_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
