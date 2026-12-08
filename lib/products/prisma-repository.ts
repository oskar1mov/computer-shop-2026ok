// Repozytorium katalogu oparte na Prisma (Lab 08). Ten sam asynchroniczny kontrakt
// co adapter JSON z Lab 06/07 (ProductRepository z ./core.ts). Bez "server-only",
// żeby testy integracyjne mogły go uruchomić z klientem bazy testowej.
import type { Prisma, PrismaClient } from "../generated/prisma/client.ts";
import type { ProductRepository } from "./core.ts";
import { MAX_PRODUCT_ID } from "./params.ts";
import { isProductType } from "./validate.ts";
import type { Product, ProductCriteria } from "./types.ts";

const productSelect = {
  id: true,
  code: true,
  name: true,
  description: true,
  image: true,
  price: true,
  amount: true,
  date: true,
  category: { select: { code: true } },
} satisfies Prisma.ProductSelect;

type ProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

// Model domenowy dla widoku: kategoria jako `type`, cena w groszach (int), data ISO.
// nameSortKey i categoryId pozostają szczegółem repozytorium.
function toDomain(row: ProductRow): Product {
  if (!isProductType(row.category.code)) {
    // niespójne dane w bazie to awaria, a nie "brak produktu"
    throw new Error(`Nieznany kod kategorii w bazie: ${row.category.code}`);
  }
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.category.code,
    price: row.price,
    amount: row.amount,
    description: row.description,
    date: row.date.toISOString(),
    image: row.image,
  };
}

export function buildWhere(criteria: ProductCriteria): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  if (criteria.type) where.category = { code: criteria.type };
  if (criteria.stock === "available") where.amount = { gt: 0 };
  if (criteria.stock === "unavailable") where.amount = 0;
  return where;
}

export function buildOrderBy(sort: ProductCriteria["sort"]): Prisma.ProductOrderByWithRelationInput[] {
  // Identyczna kolejność jak w adapterze JSON: remisy zawsze po id rosnąco.
  // nameSortKey ma COLLATE "C" (migracja), więc porównanie = bajty UTF-8.
  if (sort === "newest") return [{ date: "desc" }, { id: "asc" }];
  return [{ nameSortKey: "asc" }, { id: "asc" }];
}

export function createPrismaProductRepository(prisma: PrismaClient): ProductRepository {
  return {
    async getProducts(criteria: ProductCriteria = {}): Promise<Product[]> {
      const rows = await prisma.product.findMany({
        where: buildWhere(criteria),
        orderBy: buildOrderBy(criteria.sort ?? "name"),
        select: productSelect,
      });
      return rows.map(toDomain);
    },

    async getProductById(id: number): Promise<Product | null> {
      // Id spoza 1..2147483647 odrzucamy przed zapytaniem (bez błędu ORM dla int32).
      if (!Number.isSafeInteger(id) || id < 1 || id > MAX_PRODUCT_ID) return null;
      const row = await prisma.product.findUnique({ where: { id }, select: productSelect });
      return row ? toDomain(row) : null;
    },
  };
}
