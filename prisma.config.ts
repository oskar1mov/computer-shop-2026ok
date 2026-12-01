// Konfiguracja CLI Prisma 7 (migracje, seed, URL bazy). Aplikacja z niej NIE korzysta -
// klient w aplikacji łączy się przez adapter w lib/db.ts.
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: { url: env("DATABASE_URL") },
});
