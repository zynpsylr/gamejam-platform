import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { env } from "@/lib/env";

function createClient() {
  const adapter = new PrismaPg({ connectionString: env().DATABASE_URL });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Uygulama genelinde tek Prisma istemcisi (geliştirmede hot reload'da yeniden oluşturulmaz). */
export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type DbClient = typeof db;
/** Transaction içinde kullanılan istemci tipi. */
export type DbTx = Prisma.TransactionClient;
