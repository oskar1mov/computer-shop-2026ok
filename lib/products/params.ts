// Interpretacja parametrów z adresu URL (Lab 07). Ten moduł nie zna repozytorium:
// zamienia surowe wartości z `params` / `searchParams` na zwalidowane, typowane
// kryteria, które dopiero potem trafiają do repozytorium.
import { PRODUCT_TYPES, type ProductCriteria, type ProductType, type SortOrder } from "./types.ts";

export const MAX_PRODUCT_ID = 2147483647;

// Dokładnie cyfry dziesiętne, bez znaku, bez zer wiodących ("0" też odpada, bo id >= 1).
const PRODUCT_ID_PATTERN = /^[1-9][0-9]*$/;

/**
 * Zwraca poprawne id produktu albo null. Sprawdza CAŁY tekst (parseInt("12abc") dałby 12),
 * potem Number.isSafeInteger i zakres 1..2147483647 - wszystko przed odczytem repozytorium.
 */
export function parseProductId(raw: unknown): number | null {
  if (typeof raw !== "string" || !PRODUCT_ID_PATTERN.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) return null;
  if (value < 1 || value > MAX_PRODUCT_ID) return null;
  return value;
}

/** Surowe searchParams z Next.js: zwykły obiekt, nie URLSearchParams. */
export type RawSearchParams = { [key: string]: string | string[] | undefined };

export type TypeFilter = "all" | ProductType;
export type StockFilter = "all" | "available" | "unavailable";

export interface CatalogParams {
  type: TypeFilter;
  stock: StockFilter;
  sort: SortOrder;
}

export type CatalogParamName = keyof CatalogParams;

export const DEFAULT_CATALOG_PARAMS: Readonly<CatalogParams> = Object.freeze({
  type: "all",
  stock: "all",
  sort: "name",
});

export const TYPE_FILTER_VALUES: readonly TypeFilter[] = ["all", ...PRODUCT_TYPES];
export const STOCK_FILTER_VALUES: readonly StockFilter[] = ["all", "available", "unavailable"];
export const SORT_VALUES: readonly SortOrder[] = ["name", "newest"];

export interface CatalogParamsResult {
  params: CatalogParams;
  /** Parametry, których wartość była błędna (pusta, nieznana, powtórzona) i została zastąpiona domyślną. */
  invalid: CatalogParamName[];
}

function pickParam<T extends string>(
  raw: string | string[] | undefined,
  allowed: readonly T[],
  fallback: T
): { value: T; invalid: boolean } {
  if (raw === undefined) return { value: fallback, invalid: false }; // brak -> domyślna, bez komunikatu
  if (Array.isArray(raw)) return { value: fallback, invalid: true }; // powtórzony klucz
  if ((allowed as readonly string[]).includes(raw)) return { value: raw as T, invalid: false };
  return { value: fallback, invalid: true }; // pusty tekst albo nieznana wartość
}

/**
 * Tabela 4.1 Lab 07. Nieznane nazwy parametrów są ignorowane. Każdy rozpoznany parametr
 * jest oceniany niezależnie - błąd jednego nie kasuje pozostałych poprawnych kryteriów.
 */
export function parseCatalogParams(raw: RawSearchParams): CatalogParamsResult {
  const type = pickParam(raw.type, TYPE_FILTER_VALUES, DEFAULT_CATALOG_PARAMS.type);
  const stock = pickParam(raw.stock, STOCK_FILTER_VALUES, DEFAULT_CATALOG_PARAMS.stock);
  const sort = pickParam(raw.sort, SORT_VALUES, DEFAULT_CATALOG_PARAMS.sort);

  const invalid: CatalogParamName[] = [];
  if (type.invalid) invalid.push("type");
  if (stock.invalid) invalid.push("stock");
  if (sort.invalid) invalid.push("sort");

  return { params: { type: type.value, stock: stock.value, sort: sort.value }, invalid };
}

/** Zamienia parametry widoku na kryteria repozytorium ("all" = brak filtra). */
export function toProductCriteria(params: CatalogParams): ProductCriteria {
  const criteria: ProductCriteria = { sort: params.sort };
  if (params.type !== "all") criteria.type = params.type;
  if (params.stock !== "all") criteria.stock = params.stock;
  return criteria;
}

/** Buduje adres katalogu; wartości domyślne pomija, żeby URL był krótki i kanoniczny. */
export function catalogHref(params: CatalogParams): string {
  const query = new URLSearchParams();
  if (params.type !== DEFAULT_CATALOG_PARAMS.type) query.set("type", params.type);
  if (params.stock !== DEFAULT_CATALOG_PARAMS.stock) query.set("stock", params.stock);
  if (params.sort !== DEFAULT_CATALOG_PARAMS.sort) query.set("sort", params.sort);
  const qs = query.toString();
  return qs ? `/product-list?${qs}` : "/product-list";
}
