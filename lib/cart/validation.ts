// Walidacja wejścia mutacji koszyka (czysta, bez bazy i Next.js).
// Zamknięty kontrakt: każda operacja ma stałą listę pól; nic innego nie jest przyjmowane,
// w szczególności żadnego ID właściciela, ceny ani sumy.
import { MAX_PRODUCT_ID } from "../products/params.ts";
import type { CartErrors } from "./types.ts";

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;
/** Product.id i CartItem.id to int32 > 0 */
export const MAX_ID = MAX_PRODUCT_ID;

export const MESSAGES = {
  productId: "Niepoprawny identyfikator produktu.",
  itemId: "Niepoprawny identyfikator pozycji.",
  quantity: `Ilość musi być liczbą całkowitą od ${MIN_QUANTITY} do ${MAX_QUANTITY}.`,
  form: "Niepoprawne dane formularza.",
} as const;

export function isValidId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= MAX_ID;
}

export function isValidQuantity(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= MIN_QUANTITY &&
    value <= MAX_QUANTITY
  );
}

/** Zapis dziesiętny bez znaku, zer wiodących, spacji i wykładnika. */
function parsePositiveInt(raw: string): number | null {
  return /^[1-9][0-9]{0,9}$/.test(raw) ? Number(raw) : null;
}

/**
 * Zwraca dokładnie oczekiwane pola tekstowe albo null (nie FormData, pole nadmiarowe,
 * brakujące, powtórzone lub plik). Pola `$ACTION...` dodaje React w formularzu bez JS.
 */
export function readFields<K extends string>(
  input: unknown,
  expected: readonly K[]
): Record<K, string> | null {
  if (!(input instanceof FormData)) return null;
  for (const key of input.keys()) {
    if (!key.startsWith("$ACTION") && !(expected as readonly string[]).includes(key)) return null;
  }
  const result = {} as Record<K, string>;
  for (const key of expected) {
    const values = input.getAll(key);
    if (values.length !== 1 || typeof values[0] !== "string") return null;
    result[key] = values[0];
  }
  return result;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: CartErrors };

export function parseAddForm(input: unknown): Parsed<{ productId: number }> {
  const fields = readFields(input, ["productId"]);
  if (!fields) return { ok: false, errors: { form: MESSAGES.form } };
  const productId = parsePositiveInt(fields.productId);
  if (!isValidId(productId)) return { ok: false, errors: { productId: MESSAGES.productId } };
  return { ok: true, value: { productId } };
}

export function parseQuantityForm(input: unknown): Parsed<{ itemId: number; quantity: number }> {
  const fields = readFields(input, ["itemId", "quantity"]);
  if (!fields) return { ok: false, errors: { form: MESSAGES.form } };
  const itemId = parsePositiveInt(fields.itemId);
  const quantity = parsePositiveInt(fields.quantity);
  const errors: CartErrors = {};
  if (!isValidId(itemId)) errors.itemId = MESSAGES.itemId;
  if (!isValidQuantity(quantity)) errors.quantity = MESSAGES.quantity;
  if (!isValidId(itemId) || !isValidQuantity(quantity)) return { ok: false, errors };
  return { ok: true, value: { itemId, quantity } };
}

export function parseRemoveForm(input: unknown): Parsed<{ itemId: number }> {
  const fields = readFields(input, ["itemId"]);
  if (!fields) return { ok: false, errors: { form: MESSAGES.form } };
  const itemId = parsePositiveInt(fields.itemId);
  if (!isValidId(itemId)) return { ok: false, errors: { itemId: MESSAGES.itemId } };
  return { ok: true, value: { itemId } };
}
