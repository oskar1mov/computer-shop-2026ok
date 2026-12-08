// Konfiguracja CLI Prisma 7 (migracje, seed, URL bazy). Aplikacja z niej NIE korzysta -
// klient w aplikacji łączy się przez adapter w lib/db.ts (DATABASE_URL, adres pooled).
//
// Lab 10: osobny adres migracyjny. MIGRATE_DATABASE_URL (bezpośredni adres roli z prawami
// DDL) ma pierwszeństwo przed DATABASE_URL, ale TYLKO w procesie CLI - nie nadpisuje
// zmiennej aplikacji. Ustawia go wyłącznie scripts/db-deploy.sh (pyta o adres, nie zapisuje).
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const migrateUrl = process.env.MIGRATE_DATABASE_URL;

// Bezpiecznik: na adresie migracyjnym (zdalna baza) dozwolone są tylko migrate deploy/status,
// seed i generate. migrate dev / migrate reset / db push / migrate diff --to... są blokowane.
if (migrateUrl) {
  const args = process.argv.slice(2).join(" ");
  if (/\bmigrate\s+(dev|reset)\b|\bdb\s+(push|pull|execute)\b/.test(args)) {
    throw new Error(
      "Odmowa: MIGRATE_DATABASE_URL jest ustawione - na zdalnej bazie wolno tylko migrate deploy/status i db seed."
    );
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: { url: migrateUrl ? migrateUrl : env("DATABASE_URL") },
});
