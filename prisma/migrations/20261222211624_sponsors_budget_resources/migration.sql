-- CreateEnum
CREATE TYPE "SponsorContribution" AS ENUM ('CASH', 'IN_KIND', 'BOTH');

-- CreateEnum
CREATE TYPE "BudgetKind" AS ENUM ('INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "BudgetTransactionStatus" AS ENUM ('ACTIVE', 'VOIDED');

-- CreateEnum
CREATE TYPE "CateringMeal" AS ENUM ('BREAKFAST', 'LUNCH', 'DINNER', 'SNACK');

-- CreateEnum
CREATE TYPE "CateringStatus" AS ENUM ('PLANNED', 'CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OrganizationTaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OrganizationTaskPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH');

-- CreateTable
CREATE TABLE "sponsors" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "tier" TEXT,
    "websiteUrl" TEXT,
    "logoKey" TEXT,
    "contribution" "SponsorContribution" NOT NULL,
    "cashAmount" DECIMAL(12,2),
    "inKindDescription" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sponsors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_categories" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "BudgetKind" NOT NULL,
    "plannedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "budget_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_transactions" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "sponsorId" UUID,
    "amount" DECIMAL(12,2) NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "description" TEXT NOT NULL,
    "reference" TEXT,
    "status" "BudgetTransactionStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voidedAt" TIMESTAMPTZ(3),
    "voidedById" UUID,
    "voidReason" TEXT,

    CONSTRAINT "budget_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipment" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "serialNumber" TEXT,
    "quantity" INTEGER NOT NULL,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipment_allocations" (
    "id" UUID NOT NULL,
    "equipmentId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "teamId" UUID,
    "holderId" UUID,
    "quantity" INTEGER NOT NULL,
    "note" TEXT,
    "allocatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "allocatedById" UUID NOT NULL,
    "dueAt" TIMESTAMPTZ(3),
    "returnedAt" TIMESTAMPTZ(3),
    "returnedById" UUID,

    CONSTRAINT "equipment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workspace_allocations" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "location" TEXT NOT NULL,
    "notes" TEXT,
    "updatedById" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "workspace_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catering_plans" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "meal" "CateringMeal" NOT NULL,
    "servesAt" TIMESTAMPTZ(3) NOT NULL,
    "menu" TEXT NOT NULL,
    "headcount" INTEGER NOT NULL,
    "vendor" TEXT,
    "estimatedCost" DECIMAL(12,2),
    "notes" TEXT,
    "status" "CateringStatus" NOT NULL DEFAULT 'PLANNED',
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "catering_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_tasks" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assigneeId" UUID,
    "dueAt" TIMESTAMPTZ(3),
    "priority" "OrganizationTaskPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "OrganizationTaskStatus" NOT NULL DEFAULT 'TODO',
    "completedAt" TIMESTAMPTZ(3),
    "createdById" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sponsors_eventId_isActive_sortOrder_idx" ON "sponsors"("eventId", "isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "budget_categories_eventId_kind_idx" ON "budget_categories"("eventId", "kind");

-- CreateIndex
CREATE INDEX "budget_transactions_eventId_status_occurredAt_idx" ON "budget_transactions"("eventId", "status", "occurredAt");

-- CreateIndex
CREATE INDEX "budget_transactions_categoryId_idx" ON "budget_transactions"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_serialNumber_key" ON "equipment"("serialNumber");

-- CreateIndex
CREATE INDEX "equipment_isActive_category_idx" ON "equipment"("isActive", "category");

-- CreateIndex
CREATE INDEX "equipment_allocations_equipmentId_returnedAt_idx" ON "equipment_allocations"("equipmentId", "returnedAt");

-- CreateIndex
CREATE INDEX "equipment_allocations_eventId_returnedAt_idx" ON "equipment_allocations"("eventId", "returnedAt");

-- CreateIndex
CREATE INDEX "equipment_allocations_teamId_idx" ON "equipment_allocations"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_allocations_teamId_key" ON "workspace_allocations"("teamId");

-- CreateIndex
CREATE INDEX "workspace_allocations_eventId_idx" ON "workspace_allocations"("eventId");

-- CreateIndex
CREATE INDEX "catering_plans_eventId_servesAt_idx" ON "catering_plans"("eventId", "servesAt");

-- CreateIndex
CREATE INDEX "organization_tasks_eventId_status_idx" ON "organization_tasks"("eventId", "status");

-- CreateIndex
CREATE INDEX "organization_tasks_assigneeId_status_idx" ON "organization_tasks"("assigneeId", "status");

-- AddForeignKey
ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_categories" ADD CONSTRAINT "budget_categories_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_transactions" ADD CONSTRAINT "budget_transactions_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_transactions" ADD CONSTRAINT "budget_transactions_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "budget_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_transactions" ADD CONSTRAINT "budget_transactions_sponsorId_fkey" FOREIGN KEY ("sponsorId") REFERENCES "sponsors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_transactions" ADD CONSTRAINT "budget_transactions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_transactions" ADD CONSTRAINT "budget_transactions_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment_allocations" ADD CONSTRAINT "equipment_allocations_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment_allocations" ADD CONSTRAINT "equipment_allocations_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment_allocations" ADD CONSTRAINT "equipment_allocations_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment_allocations" ADD CONSTRAINT "equipment_allocations_holderId_fkey" FOREIGN KEY ("holderId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_allocations" ADD CONSTRAINT "workspace_allocations_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_allocations" ADD CONSTRAINT "workspace_allocations_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catering_plans" ADD CONSTRAINT "catering_plans_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_tasks" ADD CONSTRAINT "organization_tasks_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_tasks" ADD CONSTRAINT "organization_tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_tasks" ADD CONSTRAINT "organization_tasks_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- İş kuralı kısıtları
ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_cash_check" CHECK ("cashAmount" IS NULL OR "cashAmount" > 0);
ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_website_https" CHECK ("websiteUrl" IS NULL OR "websiteUrl" LIKE 'https://%');
CREATE UNIQUE INDEX "sponsors_active_name_key" ON "sponsors" ("eventId", lower("name")) WHERE "isActive";
ALTER TABLE "budget_categories" ADD CONSTRAINT "budget_categories_planned_check" CHECK ("plannedAmount" >= 0);
CREATE UNIQUE INDEX "budget_categories_active_name_key" ON "budget_categories" ("eventId", "kind", lower("name")) WHERE "isActive";
ALTER TABLE "budget_transactions" ADD CONSTRAINT "budget_transactions_amount_check" CHECK ("amount" > 0);
ALTER TABLE "budget_transactions" ADD CONSTRAINT "budget_transactions_void_check" CHECK (("status" = 'VOIDED') = ("voidedAt" IS NOT NULL));
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_quantity_check" CHECK ("quantity" >= 0);
ALTER TABLE "equipment_allocations" ADD CONSTRAINT "equipment_allocations_quantity_check" CHECK ("quantity" > 0);
ALTER TABLE "catering_plans" ADD CONSTRAINT "catering_plans_headcount_check" CHECK ("headcount" > 0);
ALTER TABLE "catering_plans" ADD CONSTRAINT "catering_plans_cost_check" CHECK ("estimatedCost" IS NULL OR "estimatedCost" >= 0);
ALTER TABLE "organization_tasks" ADD CONSTRAINT "organization_tasks_done_check" CHECK (("status" = 'DONE') = ("completedAt" IS NOT NULL));
