// Import katalogu do bazy - wspólny dla prisma/seed.ts i testów integracyjnych.
import type { PrismaClient } from "../lib/generated/prisma/client.ts";
import { nameSortKey } from "../lib/products/sort-key.ts";
import { validateProductList } from "../lib/products/validate.ts";
import { PRODUCT_TYPES, type Product, type ProductType } from "../lib/products/types.ts";

export const CATEGORY_NAMES: Record<ProductType, string> = {
  cpu: "Procesory",
  gpu: "Karty graficzne",
  ram: "Pamięci RAM",
  disk: "Dyski",
};

export interface SeedResult {
  categories: number;
  products: number;
}

/**
 * Waliduje CAŁY plik przed zapisem (transakcja nie zastępuje walidacji: chroni przed
 * częściowym zapisem, ale nie wykrywa np. duplikatu, który baza by przyjęła inaczej).
 * Następnie w jednej transakcji: upsert 4 kategorii po `code` i produktów po `id`.
 * Seed aktualizuje wszystkie importowane pola istniejących rekordów demonstracyjnych
 * (przywraca stan z pliku), nie usuwa innych wierszy i niczego nie kasuje hurtowo.
 */
export async function seedCatalog(prisma: PrismaClient, input: unknown): Promise<SeedResult> {
  if (!Array.isArray(input)) throw new Error("Plik danych musi zawierać tablicę produktów.");
  const validation = validateProductList(input);
  if (!validation.valid) {
    throw new Error(`Niepoprawne dane wejściowe:\n${validation.errors.join("\n")}`);
  }
  const products = input as Product[];

  return prisma.$transaction(
    async (tx) => {
      const categoryIds = new Map<ProductType, number>();
      for (const code of PRODUCT_TYPES) {
        const category = await tx.category.upsert({
          where: { code },
          create: { code, name: CATEGORY_NAMES[code] },
          update: { name: CATEGORY_NAMES[code] },
          select: { id: true },
        });
        categoryIds.set(code, category.id);
      }

      for (const p of products) {
        const data = {
          code: p.code,
          name: p.name,
          // klucz liczony wspólną funkcją z Lab 06, w tej samej operacji co name
          nameSortKey: nameSortKey(p.name),
          description: p.description,
          image: p.image,
          price: p.price,
          amount: p.amount,
          date: new Date(p.date),
          categoryId: categoryIds.get(p.type)!,
        };
        await tx.product.upsert({ where: { id: p.id }, create: { id: p.id, ...data }, update: data });
      }

      return { categories: categoryIds.size, products: products.length };
    },
    { timeout: 30_000 }
  );
}
