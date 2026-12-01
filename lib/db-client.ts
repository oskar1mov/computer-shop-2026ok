// Fabryka klienta Prisma 7 z adapterem PostgreSQL (driver `pg`).
// Bez "server-only": używają jej także skrypty tsx (seed, set-amount) i testy
// integracyjne, uruchamiane poza Next.js. Aplikacja korzysta z lib/db.ts.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";

export function createPrismaClient(connectionString: string | undefined): PrismaClient {
  if (!connectionString) {
    throw new Error("Brak adresu bazy danych (DATABASE_URL). Skopiuj .env.example do .env.");
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

export type { PrismaClient };
