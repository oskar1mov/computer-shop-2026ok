import "server-only";

// Jedna instancja klienta (i jedna pula pg) na PROCES aplikacji. Instancja jest trzymana
// w globalThis zawsze, także w produkcji:
//  - w `next dev` moduły są przeładowywane - bez tego każde przeładowanie otwierałoby pulę;
//  - w `next build`/`next start` strony, Route Handlery i Server Actions trafiają do
//    różnych bundli, z których każdy ma własną kopię tego modułu. Lab 10 (pomiar): przy
//    DB_POOL_MAX=3 proces trzymał 6 połączeń (dwie pule). Z globalThis - jedna pula.
// Nie wywołujemy $disconnect() po każdym zapytaniu.
import { createPrismaClient, type PrismaClient } from "./db-client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient = (globalForPrisma.prisma ??= createPrismaClient(process.env.DATABASE_URL));
