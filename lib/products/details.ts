// Logika odczytu szczegółów produktu, niezależna od Next.js (testowalna pod node --test).
// Strona i generateMetadata wywołują notFound(), gdy ta funkcja zwróci null.
import { parseProductId } from "./params.ts";
import type { Product } from "./types.ts";

export interface ProductByIdReader {
  getProductById(id: number): Promise<Product | null>;
}

/**
 * null  -> niepoprawny format/zakres id (repozytorium NIE jest pytane) albo nieznane id;
 * throw -> awaria repozytorium; wyjątek przechodzi dalej bez zmiany, nigdy nie staje się null.
 */
export async function findProductByRawId(
  rawId: string,
  repository: ProductByIdReader
): Promise<Product | null> {
  const id = parseProductId(rawId);
  if (id === null) return null;
  return repository.getProductById(id);
}
