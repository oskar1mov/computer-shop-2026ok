// Czysta logika repozytorium, bez importu "server-only" - dzięki temu ten plik
// da się uruchomić bezpośrednio pod `node --test`, poza bundlerem Next.js.
// Wejściem produkcyjnym dla aplikacji jest ./repository.ts (opakowuje ten moduł
// importem "server-only", żeby nie dało się go przypadkiem użyć w komponencie klienckim).
import productsData from "../../data/products.json" with { type: "json" };
import { compareNameKeys, nameSortKey } from "./sort-key.ts";
import type { Product, ProductCriteria } from "./types.ts";

export interface ProductRepository {
  getProducts(criteria?: ProductCriteria): Promise<Product[]>;
  getProductById(id: number): Promise<Product | null>;
}

function sortProducts(products: Product[], sort: ProductCriteria["sort"]): Product[] {
  // `products` jest już nową tablicą (wynik filter/slice) - dane źródłowe nie są mutowane.
  if (sort === "newest") {
    return products.sort((a, b) => {
      const byDate = new Date(b.date).getTime() - new Date(a.date).getTime();
      return byDate !== 0 ? byDate : a.id - b.id;
    });
  }
  // domyślnie: sortowanie po nazwie rosnąco, bajtowe porównanie UTF-8 (nie locale)
  return products.sort((a, b) => {
    const byName = compareNameKeys(nameSortKey(a.name), nameSortKey(b.name));
    return byName !== 0 ? byName : a.id - b.id;
  });
}

/** Repozytorium nad dowolną tablicą produktów (tylko odczyt). Używane też w testach. */
export function createJsonProductRepository(source: readonly Product[]): ProductRepository {
  return {
    async getProducts(criteria: ProductCriteria = {}): Promise<Product[]> {
      const result = source.filter((p) => {
        if (criteria.type && p.type !== criteria.type) return false;
        if (criteria.stock === "available" && !(p.amount > 0)) return false;
        if (criteria.stock === "unavailable" && p.amount !== 0) return false;
        return true;
      });
      return sortProducts(result, criteria.sort ?? "name");
    },

    async getProductById(id: number): Promise<Product | null> {
      return source.find((p) => p.id === id) ?? null;
    },
  };
}

export const productRepository = createJsonProductRepository(productsData as Product[]);

export type { Product, ProductCriteria } from "./types.ts";
