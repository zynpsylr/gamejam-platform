-- CreateEnum
CREATE TYPE "CreativeInputType" AS ENUM ('TEXT', 'COLOR', 'SENTENCE');

-- CreateEnum
CREATE TYPE "TeamGenerationStatus" AS ENUM ('PREVIEW', 'FINALIZED', 'DISCARDED');

-- AlterTable
ALTER TABLE "event_memberships" ADD COLUMN     "category" "ApplicationCategory";

-- AlterTable
ALTER TABLE "event_settings" ADD COLUMN     "designersPerTeam" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "programmersPerTeam" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "teamCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "competitionEndsAt" TIMESTAMPTZ(3),
ADD COLUMN     "competitionStartsAt" TIMESTAMPTZ(3),
ADD COLUMN     "creativeInputDeadline" TIMESTAMPTZ(3),
ADD COLUMN     "juryEndsAt" TIMESTAMPTZ(3),
ADD COLUMN     "juryStartsAt" TIMESTAMPTZ(3),
ADD COLUMN     "resultsAt" TIMESTAMPTZ(3),
ADD COLUMN     "submissionDeadline" TIMESTAMPTZ(3),
ADD COLUMN     "teamsPublishedAt" TIMESTAMPTZ(3),
ADD COLUMN     "trainingEndsAt" TIMESTAMPTZ(3),
ADD COLUMN     "trainingStartsAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "creative_input_fields" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "type" "CreativeInputType" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "creative_input_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creative_inputs" (
    "id" UUID NOT NULL,
    "fieldId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "creative_inputs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_generations" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "status" "TeamGenerationStatus" NOT NULL DEFAULT 'PREVIEW',
    "seed" INTEGER NOT NULL,
    "assignment" JSONB NOT NULL,
    "rules" JSONB NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalizedAt" TIMESTAMPTZ(3),

    CONSTRAINT "team_generations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "generationId" UUID,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "bio" TEXT,
    "githubUrl" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_members" (
    "id" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "category" "ApplicationCategory" NOT NULL,
    "joinedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMPTZ(3),
    "leftReason" TEXT,
    "changedById" UUID,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "creative_input_fields_eventId_sortOrder_idx" ON "creative_input_fields"("eventId", "sortOrder");

-- CreateIndex
CREATE INDEX "creative_inputs_userId_idx" ON "creative_inputs"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "creative_inputs_fieldId_userId_key" ON "creative_inputs"("fieldId", "userId");

-- CreateIndex
CREATE INDEX "team_generations_eventId_createdAt_idx" ON "team_generations"("eventId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "teams_eventId_number_key" ON "teams"("eventId", "number");

-- CreateIndex
CREATE INDEX "team_members_teamId_idx" ON "team_members"("teamId");

-- CreateIndex
CREATE INDEX "team_members_eventId_userId_idx" ON "team_members"("eventId", "userId");

-- AddForeignKey
ALTER TABLE "creative_input_fields" ADD CONSTRAINT "creative_input_fields_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creative_inputs" ADD CONSTRAINT "creative_inputs_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "creative_input_fields"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creative_inputs" ADD CONSTRAINT "creative_inputs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_generations" ADD CONSTRAINT "team_generations_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_generations" ADD CONSTRAINT "team_generations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_generationId_fkey" FOREIGN KEY ("generationId") REFERENCES "team_generations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Bir katılımcı bir etkinlikte en fazla bir aktif takımda olabilir.
CREATE UNIQUE INDEX "team_members_active_event_user_key" ON "team_members"("eventId", "userId") WHERE "leftAt" IS NULL;
ALTER TABLE "event_settings" ADD CONSTRAINT "event_settings_team_rules_check" CHECK ("teamCount" >= 0 AND "teamCount" <= 200 AND "programmersPerTeam" >= 0 AND "programmersPerTeam" <= 20 AND "designersPerTeam" >= 0 AND "designersPerTeam" <= 20);
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_left_check" CHECK (("leftAt" IS NULL) = ("leftReason" IS NULL));
ALTER TABLE "teams" ADD CONSTRAINT "teams_number_check" CHECK ("number" >= 1);
ALTER TABLE "events" ADD CONSTRAINT "events_competition_order_check" CHECK ("competitionStartsAt" IS NULL OR "competitionEndsAt" IS NULL OR "competitionStartsAt" < "competitionEndsAt");
