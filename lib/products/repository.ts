import "server-only";

// Punkt wejścia dla aplikacji (Server Components, Route Handlers). Od Lab 08 dane
// pochodzą z PostgreSQL przez Prisma; kontrakt (ProductRepository) bez zmian.
// Brak cichego powrotu do pliku JSON - awaria bazy odrzuca Promise.
import { prisma } from "@/lib/db";
import { createPrismaProductRepository } from "./prisma-repository";

export const productRepository = createPrismaProductRepository(prisma);
export type { Product, ProductCriteria } from "./types";
