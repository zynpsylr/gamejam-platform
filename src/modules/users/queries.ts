import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { type Actor, requireSystemAdmin } from "@/lib/authorization";
import { emailVisibleTo } from "@/lib/demo";
import { SYNTHETIC_EMAIL_DOMAIN, isDemoEmail } from "@/config/demo-accounts";
import { NotFoundError } from "@/lib/errors";
import type { UserListFilter } from "@/modules/users/schemas";

import { describeUserAgent } from "@/utils/user-agent";

export const USER_PAGE_SIZE = 20;

export async function listUsers(actor: Actor, filter: UserListFilter) {
  requireSystemAdmin(actor);
  const where: Prisma.UserWhereInput = {
    AND: [
      filter.status ? { isActive: filter.status === "active" } : {},
      filter.q
        ? { OR: [{ name: { contains: filter.q, mode: "insensitive" } }, { email: { contains: filter.q, mode: "insensitive", ...(isDemoEmail(actor.email) ? { endsWith: SYNTHETIC_EMAIL_DOMAIN } : {}) } }] }
        : {},
    ],
  };
  const [total, rows] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filter.page - 1) * USER_PAGE_SIZE,
      take: USER_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
        roles: { select: { role: true } },
        accounts: { where: { providerId: "credential" }, select: { id: true } },
        _count: { select: { eventMemberships: true } },
      },
    }),
  ]);
  return {
    rows: rows.map(({ accounts, ...row }) => ({ ...row, email: emailVisibleTo(actor, row.email), activated: accounts.length > 0 })),
    total,
    page: filter.page,
    pageCount: Math.max(1, Math.ceil(total / USER_PAGE_SIZE)),
  };
}

export async function getUserDetail(actor: Actor, userId: string) {
  requireSystemAdmin(actor);
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      isActive: true,
      deactivatedAt: true,
      createdAt: true,
      roles: { select: { role: true } },
      accounts: { where: { providerId: "credential" }, select: { id: true } },
      eventMemberships: {
        orderBy: { createdAt: "desc" },
        select: { id: true, role: true, event: { select: { id: true, name: true, year: true } } },
      },
    },
  });
  if (!user) throw new NotFoundError("Kullanıcı bulunamadı.");
  const { accounts, ...rest } = user;
  return { ...rest, email: emailVisibleTo(actor, rest.email), activated: accounts.length > 0 };
}

/** Profil sayfası: yalnızca oturumdaki kullanıcının kendi bilgileri. */
export async function getOwnProfile(actor: Actor) {
  return db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { name: true, email: true, phone: true, image: true, githubUrl: true, portfolioUrl: true, bio: true, createdAt: true } });
}

/** Kullanıcının kendi açık oturumları (en son kullanılan önce). Oturum anahtarı hiçbir zaman dönmez. */
export async function listOwnSessions(actor: Actor, currentId: string | null, now = new Date()) {
  const rows = await db.session.findMany({ where: { userId: actor.id, expiresAt: { gt: now } }, orderBy: { updatedAt: "desc" }, select: { id: true, ipAddress: true, userAgent: true, createdAt: true, updatedAt: true } });
  return rows.map(({ userAgent, ...row }) => ({ ...row, device: describeUserAgent(userAgent), isCurrent: row.id === currentId }));
}
