// Pomocnicze funkcje bazy testowej. Każda operacja niszcząca jest poprzedzona
// sprawdzeniem, że połączenie wskazuje bazę shop_test (nie bazę aplikacji).
import "dotenv/config";
import { spawnSync } from "node:child_process";
import { createPrismaClient, type PrismaClient } from "../../lib/db-client.ts";

export const TEST_DB_NAME = "shop_test";

export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Brak TEST_DATABASE_URL w .env.");
  if (new URL(url).pathname !== `/${TEST_DB_NAME}`) {
    throw new Error(`TEST_DATABASE_URL musi wskazywać bazę ${TEST_DB_NAME}.`);
  }
  if (process.env.DATABASE_URL && new URL(process.env.DATABASE_URL).pathname === `/${TEST_DB_NAME}`) {
    throw new Error("DATABASE_URL i TEST_DATABASE_URL nie mogą wskazywać tej samej bazy testowej.");
  }
  return url;
}

export async function assertConnectedToTestDb(prisma: PrismaClient): Promise<void> {
  const [row] = await prisma.$queryRaw<{ db: string }[]>`select current_database() as db`;
  if (row.db !== TEST_DB_NAME) {
    throw new Error(`Odmowa czyszczenia: połączono z bazą "${row.db}", oczekiwano "${TEST_DB_NAME}".`);
  }
}

/** Pusta baza -> schemat wyłącznie z historii migracji (prisma migrate deploy). */
export async function recreateSchemaFromMigrations(prisma: PrismaClient): Promise<void> {
  await assertConnectedToTestDb(prisma);
  await prisma.$executeRawUnsafe('DROP SCHEMA IF EXISTS "public" CASCADE');
  await prisma.$executeRawUnsafe('CREATE SCHEMA "public"');
  // MIGRATE_DATABASE_URL (adres zdalnej bazy z db-deploy.sh) ma w prisma.config.ts
  // pierwszeństwo - usuwamy go, żeby migracja testowa trafiła wyłącznie w shop_test.
  const { MIGRATE_DATABASE_URL: _ignored, ...baseEnv } = process.env;
  void _ignored;
  const result = spawnSync("npx", ["--no-install", "prisma", "migrate", "deploy"], {
    env: { ...baseEnv, DATABASE_URL: testDatabaseUrl() },
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`prisma migrate deploy nie powiodło się:\n${result.stdout}\n${result.stderr}`);
  }
}

export async function truncateCatalog(prisma: PrismaClient): Promise<void> {
  await assertConnectedToTestDb(prisma);
  await prisma.$executeRawUnsafe('TRUNCATE "CartItem", "Product", "Category" RESTART IDENTITY');
}

export function createTestClient(): PrismaClient {
  return createPrismaClient(testDatabaseUrl());
}
