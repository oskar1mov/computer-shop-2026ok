import { PRODUCT_TYPES, type Product, type ProductType } from "./types.ts";

// Walidacja kontraktu danych produktu (Tabela 4.1). Samo rzutowanie `as Product`
// nie jest walidacją - te funkcje faktycznie sprawdzają każde pole.

const MAX_INT32 = 2147483647;
// Znak U+0000 budujemy przez kod znaku (nie literałem w cudzysłowie), żeby
// w tym pliku źródłowym nie znalazł się surowy bajt NUL.
const NUL_CHAR = String.fromCharCode(0);

function isSafeRangeInt(value: unknown, max: number = MAX_INT32): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function isNonEmptyUnicodeText(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.trim().length === 0) return false;
  if (value.indexOf(NUL_CHAR) !== -1) return false;
  return true;
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString() === value;
}

export function isProductType(value: unknown): value is ProductType {
  return typeof value === "string" && (PRODUCT_TYPES as readonly string[]).includes(value);
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateProduct(value: unknown): ValidationResult {
  const errors: string[] = [];
  if (typeof value !== "object" || value === null) {
    return { valid: false, errors: ["Produkt musi być obiektem."] };
  }
  const p = value as Record<string, unknown>;

  if (!isSafeRangeInt(p.id) || p.id === 0) errors.push("id musi być liczbą całkowitą 1..2147483647.");
  if (typeof p.code !== "string" || !/^[A-Z0-9]{10}$/.test(p.code)) {
    errors.push("code musi być 10-znakowym kodem z wielkich liter A-Z lub cyfr.");
  }
  if (!isNonEmptyUnicodeText(p.name)) errors.push("name musi być niepustym tekstem bez znaku U+0000.");
  if (!isProductType(p.type)) errors.push("type musi być jedną z wartości: cpu, gpu, ram, disk.");
  if (!isSafeRangeInt(p.price)) errors.push("price musi być liczbą całkowitą 0..2147483647 (grosze).");
  if (!isSafeRangeInt(p.amount)) errors.push("amount musi być liczbą całkowitą 0..2147483647 (sztuki).");
  if (typeof p.description !== "string" || p.description.indexOf(NUL_CHAR) !== -1) {
    errors.push("description musi być tekstem bez znaku U+0000.");
  }
  if (!isValidIsoDate(p.date)) errors.push("date musi być poprawną datą UTC w formacie ISO 8601.");
  if (typeof p.image !== "string" || !p.image.startsWith("/")) {
    errors.push("image musi być lokalną ścieżką zaczynającą się od \"/\".");
  }

  return { valid: errors.length === 0, errors };
}

export function isProduct(value: unknown): value is Product {
  return validateProduct(value).valid;
}

export function validateProductList(values: unknown[]): ValidationResult {
  const errors: string[] = [];
  const seenIds = new Set<number>();
  const seenCodes = new Set<string>();

  values.forEach((value, index) => {
    const result = validateProduct(value);
    if (!result.valid) {
      errors.push(`Produkt #${index}: ${result.errors.join(" ")}`);
      return;
    }
    const p = value as Product;
    if (seenIds.has(p.id)) errors.push(`Produkt #${index}: zduplikowane id=${p.id}.`);
    seenIds.add(p.id);
    if (seenCodes.has(p.code)) errors.push(`Produkt #${index}: zduplikowany code=${p.code}.`);
    seenCodes.add(p.code);
  });

  return { valid: errors.length === 0, errors };
}
