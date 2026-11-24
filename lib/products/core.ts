// Czysta logika repozytorium, bez importu "server-only" - dzięki temu ten plik
// da się uruchomić bezpośrednio pod `node --test`, poza bundlerem Next.js.
// Wejściem produkcyjnym dla aplikacji jest ./repository.ts (opakowuje ten moduł
// importem "server-only", żeby nie dało się go przypadkiem użyć w komponencie klienckim).
import productsData from "../../data/products.json" with { type: "json" };
import type { Product, ProductCriteria } from "./types.ts";

const allProducts = productsData as Product[];

function sortKey(name: string): Buffer {
  return Buffer.from(name.normalize("NFC").toLowerCase().normalize("NFC"), "utf8");
}

function sortProducts(products: Product[], sort: ProductCriteria["sort"]): Product[] {
  const copy = [...products];
  if (sort === "newest") {
    copy.sort((a, b) => {
      const byDate = new Date(b.date).getTime() - new Date(a.date).getTime();
      return byDate !== 0 ? byDate : a.id - b.id;
    });
    return copy;
  }
  // domyślnie: sortowanie po nazwie rosnąco, bajtowe porównanie UTF-8 (nie locale)
  copy.sort((a, b) => {
    const byName = Buffer.compare(sortKey(a.name), sortKey(b.name));
    return byName !== 0 ? byName : a.id - b.id;
  });
  return copy;
}

export const productRepository = {
  async getProducts(criteria: ProductCriteria = {}): Promise<Product[]> {
    let result = allProducts;
    if (criteria.type) {
      result = result.filter((p) => p.type === criteria.type);
    }
    if (criteria.stock === "available") {
      result = result.filter((p) => p.amount > 0);
    } else if (criteria.stock === "unavailable") {
      result = result.filter((p) => p.amount === 0);
    }
    return sortProducts(result, criteria.sort ?? "name");
  },

  async getProductById(id: number): Promise<Product | null> {
    const found = allProducts.find((p) => p.id === id);
    return found ?? null;
  },
};

export type { Product, ProductCriteria } from "./types.ts";
