import "server-only";

// Jedna instancja klienta na proces aplikacji. W `next dev` moduły są przeładowywane,
// więc instancję trzymamy w globalThis - bez tego każde przeładowanie otwierałoby nową
// pulę połączeń. Nie wywołujemy $disconnect() po każdym zapytaniu.
import { createPrismaClient, type PrismaClient } from "./db-client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? createPrismaClient(process.env.DATABASE_URL);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
