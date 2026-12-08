// Fabryka klienta Prisma 7 z adapterem PostgreSQL (driver `pg`).
// Bez "server-only": używają jej także skrypty tsx (seed, set-amount, bench) i testy
// integracyjne, uruchamiane poza Next.js. Aplikacja korzysta z lib/db.ts.
//
// Lab 10 (wdrożenie): pula `pg.Pool` jest tworzona jawnie, żeby:
//  - ograniczyć liczbę połączeń JEDNEJ instancji funkcji (DB_POOL_MAX, domyślnie 3) -
//    współdzielony klient działa w obrębie procesu, a chmura uruchamia wiele instancji;
//  - zamykać bezczynne połączenia (idleTimeoutMillis), zanim instancja zostanie uśpiona;
//  - przekazać pulę do `attachDatabasePool` z @vercel/functions (Fluid Compute).
//    Poza Vercel (brak VERCEL_URL/VERCEL_REGION) funkcja nic nie robi.
// TLS: ustawienia wynikają z adresu (`sslmode=verify-full` u dostawcy). Weryfikacja
// certyfikatu NIE jest wyłączana (`rejectUnauthorized: false` jest zabronione).
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { poolOptions, type Env } from "./db-pool.ts";

export function createPool(connectionString: string, env: Env = process.env): pg.Pool {
  const pool = new pg.Pool({ connectionString, ...poolOptions(env) });
  // Błąd bezczynnego połączenia (np. baza uśpiona/zrestartowana) nie może zabić procesu.
  // Logujemy tylko kod błędu - bez adresu połączenia i treści zapytania.
  pool.on("error", (error) => {
    const code = (error as { code?: string }).code ?? "unknown";
    console.error(`[db] błąd bezczynnego połączenia puli (code=${code})`);
  });
  attachDatabasePool(pool);
  return pool;
}

export function createPrismaClient(connectionString: string | undefined): PrismaClient {
  if (!connectionString) {
    throw new Error("Brak adresu bazy danych (DATABASE_URL). Skopiuj .env.example do .env.");
  }
  // disposeExternalPool: $disconnect() zamyka też pulę (skrypty i testy kończą się od razu).
  const adapter = new PrismaPg(createPool(connectionString), { disposeExternalPool: true });
  return new PrismaClient({ adapter });
}

export type { PrismaClient };
