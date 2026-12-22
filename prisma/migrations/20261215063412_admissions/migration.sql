-- CreateEnum
CREATE TYPE "AdmissionStatus" AS ENUM ('INVITED', 'CONFIRMED', 'DECLINED', 'EXPIRED');

-- AlterTable
ALTER TABLE "application_settings" ADD COLUMN     "gradePriorityBonus" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "invitationResponseHours" INTEGER NOT NULL DEFAULT 72,
ADD COLUMN     "previouslyNotAcceptedBonus" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "priorityGrades" INTEGER[] DEFAULT ARRAY[2, 3]::INTEGER[];

-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "manualDecision" "ApplicationStatus",
ADD COLUMN     "manualDecisionReason" TEXT,
ADD COLUMN     "rankPosition" INTEGER,
ADD COLUMN     "rankScore" DECIMAL(6,2);

-- CreateTable
CREATE TABLE "application_criteria" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "weight" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "application_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_reviews" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "application_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_review_scores" (
    "id" UUID NOT NULL,
    "reviewId" UUID NOT NULL,
    "criterionId" UUID NOT NULL,
    "score" INTEGER NOT NULL,

    CONSTRAINT "application_review_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admissions" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "status" "AdmissionStatus" NOT NULL DEFAULT 'INVITED',
    "invitedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responseDeadline" TIMESTAMPTZ(3) NOT NULL,
    "respondedAt" TIMESTAMPTZ(3),
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "admissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "application_criteria_eventId_isActive_sortOrder_idx" ON "application_criteria"("eventId", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "application_criteria_eventId_name_key" ON "application_criteria"("eventId", "name");

-- CreateIndex
CREATE INDEX "application_reviews_reviewerId_idx" ON "application_reviews"("reviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "application_reviews_applicationId_reviewerId_key" ON "application_reviews"("applicationId", "reviewerId");

-- CreateIndex
CREATE INDEX "application_review_scores_criterionId_idx" ON "application_review_scores"("criterionId");

-- CreateIndex
CREATE UNIQUE INDEX "application_review_scores_reviewId_criterionId_key" ON "application_review_scores"("reviewId", "criterionId");

-- CreateIndex
CREATE UNIQUE INDEX "admissions_applicationId_key" ON "admissions"("applicationId");

-- CreateIndex
CREATE INDEX "admissions_eventId_status_responseDeadline_idx" ON "admissions"("eventId", "status", "responseDeadline");

-- AddForeignKey
ALTER TABLE "application_criteria" ADD CONSTRAINT "application_criteria_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_reviews" ADD CONSTRAINT "application_reviews_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_reviews" ADD CONSTRAINT "application_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_review_scores" ADD CONSTRAINT "application_review_scores_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "application_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_review_scores" ADD CONSTRAINT "application_review_scores_criterionId_fkey" FOREIGN KEY ("criterionId") REFERENCES "application_criteria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admissions" ADD CONSTRAINT "admissions_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admissions" ADD CONSTRAINT "admissions_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admissions" ADD CONSTRAINT "admissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Veri bütünlüğü kısıtları (uygulama katmanındaki doğrulamaya ek olarak)
ALTER TABLE "application_criteria" ADD CONSTRAINT "application_criteria_weight_check" CHECK ("weight" BETWEEN 1 AND 100);
ALTER TABLE "application_criteria" ADD CONSTRAINT "application_criteria_max_score_check" CHECK ("maxScore" BETWEEN 1 AND 100);
ALTER TABLE "application_review_scores" ADD CONSTRAINT "application_review_scores_score_check" CHECK ("score" >= 0);
ALTER TABLE "application_settings" ADD CONSTRAINT "application_settings_bonus_check" CHECK ("gradePriorityBonus" BETWEEN 0 AND 50 AND "previouslyNotAcceptedBonus" BETWEEN 0 AND 50);
ALTER TABLE "application_settings" ADD CONSTRAINT "application_settings_invitation_hours_check" CHECK ("invitationResponseHours" BETWEEN 1 AND 720);
ALTER TABLE "applications" ADD CONSTRAINT "applications_manual_decision_reason_check" CHECK ("manualDecision" IS NULL OR length(trim("manualDecisionReason")) >= 5);
