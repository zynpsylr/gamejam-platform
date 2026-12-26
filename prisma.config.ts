import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node --conditions=react-server --import tsx prisma/seed.ts",
  },
  datasource: {
    // Neon gibi bağlantı havuzlu servislerde migration doğrudan bağlantı ister.
    url: process.env.DATABASE_URL_UNPOOLED || env("DATABASE_URL"),
  },
});
