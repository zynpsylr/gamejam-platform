import { db } from "@/lib/db";
import { loadActor, type Actor } from "@/lib/authorization";
import type { Role } from "@/generated/prisma/enums";

/** Tüm tabloları boşaltır (yalnızca test veritabanı; setup-env bunu garanti eder). */
export async function resetDatabase() {
  await db.$executeRawUnsafe(
    `TRUNCATE TABLE "email_outbox", "certificates", "certificate_templates", "organization_tasks", "catering_plans", "workspace_allocations", "equipment_allocations", "equipment", "budget_transactions", "budget_categories", "sponsors", "media_team_tags", "media_reports", "media_comments", "media_likes", "media_tags", "media_items", "media_albums", "notifications", "announcements", "email_templates", "public_votes", "awards", "evaluation_scores", "evaluations", "jury_assignments", "evaluation_criteria", "game_screenshots", "games", "game_versions", "support_replies", "support_requests", "devlogs", "team_tasks", "competitions", "team_members", "teams", "team_generations", "creative_inputs", "creative_input_fields", "instructor_payments", "training_duration_approvals", "instructor_rates", "attendance_history", "attendances", "attendance_sessions", "training_feedback", "training_answers", "training_questions", "training_materials", "training_instructors", "trainings", "admissions", "application_review_scores", "application_reviews", "application_criteria", "faculties", "audit_logs", "event_memberships", "event_faqs", "event_themes", "event_settings", "events", "user_roles", "sessions", "accounts", "verifications", "rate_limits", "users" CASCADE`,
  );
}

let counter = 0;

export async function createTestUser(options: { globalRoles?: Role[]; name?: string; isActive?: boolean } = {}) {
  counter += 1;
  const user = await db.user.create({
    data: {
      name: options.name ?? `Test Kullanıcı ${counter}`,
      email: `kullanici${counter}-${Date.now()}@kamp.test`,
      isActive: options.isActive ?? true,
      roles: options.globalRoles ? { create: options.globalRoles.map((role) => ({ role })) } : undefined,
    },
  });
  return user;
}

export async function createActor(options: { globalRoles?: Role[]; name?: string } = {}): Promise<Actor> {
  const user = await createTestUser(options);
  const actor = await loadActor(user.id);
  if (!actor) throw new Error("actor oluşturulamadı");
  return actor;
}

export async function createTestEvent(overrides: Partial<Parameters<typeof db.event.create>[0]["data"]> = {}) {
  counter += 1;
  return db.event.create({
    data: {
      name: `Test Etkinliği ${counter}`,
      year: 2027,
      slug: `test-etkinligi-${counter}-${Date.now()}`,
      settings: { create: {} },
      theme: { create: {} },
      ...overrides,
    },
  });
}

export async function addMembership(eventId: string, userId: string, role: Role) {
  return db.eventMembership.create({ data: { eventId, userId, role } });
}
