-- CreateEnum
CREATE TYPE "TrainingStatus" AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'LATE', 'EXCUSED', 'ABSENT');

-- CreateEnum
CREATE TYPE "AttendanceMethod" AS ENUM ('QR', 'MANUAL');

-- CreateEnum
CREATE TYPE "DurationApprovalStatus" AS ENUM ('REPORTED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

-- AlterTable
ALTER TABLE "event_settings" ADD COLUMN     "lateThresholdMinutes" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "minAttendanceRate" INTEGER NOT NULL DEFAULT 70;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "githubUrl" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "portfolioUrl" TEXT;

-- CreateTable
CREATE TABLE "trainings" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "status" "TrainingStatus" NOT NULL DEFAULT 'SCHEDULED',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "trainings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_instructors" (
    "id" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_instructors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_materials" (
    "id" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_questions" (
    "id" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_answers" (
    "id" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_feedback" (
    "id" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "training_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_sessions" (
    "id" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "qrTokenHash" TEXT,
    "qrExpiresAt" TIMESTAMPTZ(3),
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendances" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "method" "AttendanceMethod" NOT NULL,
    "checkedInAt" TIMESTAMPTZ(3),
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "attendances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_history" (
    "id" UUID NOT NULL,
    "attendanceId" UUID NOT NULL,
    "fromStatus" "AttendanceStatus",
    "toStatus" "AttendanceStatus" NOT NULL,
    "method" "AttendanceMethod" NOT NULL,
    "reason" TEXT,
    "changedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_rates" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "trainingId" UUID,
    "hourlyRate" DECIMAL(12,2) NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instructor_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_duration_approvals" (
    "id" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "instructorId" UUID NOT NULL,
    "reportedMinutes" INTEGER NOT NULL,
    "reportedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "instructorNote" TEXT,
    "status" "DurationApprovalStatus" NOT NULL DEFAULT 'REPORTED',
    "approvedMinutes" INTEGER,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMPTZ(3),
    "reviewNote" TEXT,

    CONSTRAINT "training_duration_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_payments" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "approvalId" UUID NOT NULL,
    "minutes" INTEGER NOT NULL,
    "hourlyRate" DECIMAL(12,2) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMPTZ(3),
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "instructor_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "trainings_eventId_startsAt_idx" ON "trainings"("eventId", "startsAt");

-- CreateIndex
CREATE INDEX "training_instructors_userId_idx" ON "training_instructors"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "training_instructors_trainingId_userId_key" ON "training_instructors"("trainingId", "userId");

-- CreateIndex
CREATE INDEX "training_materials_trainingId_isActive_idx" ON "training_materials"("trainingId", "isActive");

-- CreateIndex
CREATE INDEX "training_questions_trainingId_createdAt_idx" ON "training_questions"("trainingId", "createdAt");

-- CreateIndex
CREATE INDEX "training_answers_questionId_createdAt_idx" ON "training_answers"("questionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "training_feedback_trainingId_userId_key" ON "training_feedback"("trainingId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_sessions_qrTokenHash_key" ON "attendance_sessions"("qrTokenHash");

-- CreateIndex
CREATE INDEX "attendance_sessions_trainingId_startsAt_idx" ON "attendance_sessions"("trainingId", "startsAt");

-- CreateIndex
CREATE INDEX "attendances_userId_idx" ON "attendances"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "attendances_sessionId_userId_key" ON "attendances"("sessionId", "userId");

-- CreateIndex
CREATE INDEX "attendance_history_attendanceId_createdAt_idx" ON "attendance_history"("attendanceId", "createdAt");

-- CreateIndex
CREATE INDEX "instructor_rates_eventId_userId_createdAt_idx" ON "instructor_rates"("eventId", "userId", "createdAt");

-- CreateIndex
CREATE INDEX "training_duration_approvals_status_idx" ON "training_duration_approvals"("status");

-- CreateIndex
CREATE UNIQUE INDEX "training_duration_approvals_trainingId_instructorId_key" ON "training_duration_approvals"("trainingId", "instructorId");

-- CreateIndex
CREATE UNIQUE INDEX "instructor_payments_approvalId_key" ON "instructor_payments"("approvalId");

-- CreateIndex
CREATE INDEX "instructor_payments_eventId_userId_idx" ON "instructor_payments"("eventId", "userId");

-- CreateIndex
CREATE INDEX "instructor_payments_userId_status_idx" ON "instructor_payments"("userId", "status");

-- AddForeignKey
ALTER TABLE "trainings" ADD CONSTRAINT "trainings_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_instructors" ADD CONSTRAINT "training_instructors_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_instructors" ADD CONSTRAINT "training_instructors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_materials" ADD CONSTRAINT "training_materials_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_materials" ADD CONSTRAINT "training_materials_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_questions" ADD CONSTRAINT "training_questions_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_questions" ADD CONSTRAINT "training_questions_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_answers" ADD CONSTRAINT "training_answers_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "training_questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_answers" ADD CONSTRAINT "training_answers_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_feedback" ADD CONSTRAINT "training_feedback_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_feedback" ADD CONSTRAINT "training_feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendances" ADD CONSTRAINT "attendances_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "attendance_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendances" ADD CONSTRAINT "attendances_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_history" ADD CONSTRAINT "attendance_history_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "attendances"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_history" ADD CONSTRAINT "attendance_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_rates" ADD CONSTRAINT "instructor_rates_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_rates" ADD CONSTRAINT "instructor_rates_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_rates" ADD CONSTRAINT "instructor_rates_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_duration_approvals" ADD CONSTRAINT "training_duration_approvals_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_duration_approvals" ADD CONSTRAINT "training_duration_approvals_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_payments" ADD CONSTRAINT "instructor_payments_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_payments" ADD CONSTRAINT "instructor_payments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_payments" ADD CONSTRAINT "instructor_payments_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_payments" ADD CONSTRAINT "instructor_payments_approvalId_fkey" FOREIGN KEY ("approvalId") REFERENCES "training_duration_approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Veri bütünlüğü kısıtları
ALTER TABLE "trainings" ADD CONSTRAINT "trainings_dates_check" CHECK ("startsAt" < "endsAt");
ALTER TABLE "training_instructors" ADD CONSTRAINT "training_instructors_role_check" CHECK ("role" IN ('INSTRUCTOR', 'ASSISTANT_INSTRUCTOR'));
ALTER TABLE "training_materials" ADD CONSTRAINT "training_materials_url_check" CHECK ("url" ~ '^https://');
ALTER TABLE "training_feedback" ADD CONSTRAINT "training_feedback_rating_check" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "event_settings" ADD CONSTRAINT "event_settings_attendance_check" CHECK ("minAttendanceRate" BETWEEN 0 AND 100 AND "lateThresholdMinutes" BETWEEN 0 AND 240);
ALTER TABLE "instructor_rates" ADD CONSTRAINT "instructor_rates_positive_check" CHECK ("hourlyRate" >= 0);
ALTER TABLE "training_duration_approvals" ADD CONSTRAINT "training_duration_minutes_check" CHECK ("reportedMinutes" BETWEEN 1 AND 1440 AND ("approvedMinutes" IS NULL OR "approvedMinutes" BETWEEN 0 AND 1440));
ALTER TABLE "instructor_payments" ADD CONSTRAINT "instructor_payments_amount_check" CHECK ("amount" >= 0 AND "hourlyRate" >= 0 AND "minutes" >= 0);
ALTER TABLE "instructor_payments" ADD CONSTRAINT "instructor_payments_paid_check" CHECK (("status" = 'PAID') = ("paidAt" IS NOT NULL));
