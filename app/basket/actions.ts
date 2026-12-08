"use server";

// Mutacje koszyka. Każda akcja to publiczny endpoint POST: waliduje zamknięty zestaw pól,
// a tożsamość i własność sprawdza warstwa danych (lib/cart/data.ts).
// Ochrona CSRF: Next.js przyjmuje akcje tylko metodą POST i porównuje Origin z Host,
// a cookie sesji ma SameSite=Lax.
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import * as cart from "@/lib/cart/data";
import { parseAddForm, parseQuantityForm, parseRemoveForm } from "@/lib/cart/validation";
import type { CartResult } from "@/lib/cart/types";

export type CartActionState = CartResult | null;

async function run(operation: () => Promise<CartResult>): Promise<CartResult> {
  let result: CartResult;
  try {
    result = await operation();
  } catch (error) {
    unstable_rethrow(error); // redirect()/notFound() i sygnały Next.js nie są błędem zapisu
    console.error("Błąd mutacji koszyka:", error); // szczegóły tylko w logu serwera
    return { ok: false, errors: { form: "Nie udało się zapisać zmian. Spróbuj ponownie." } };
  }
  if (result.ok) revalidatePath("/basket");
  return result;
}

export async function addProductAction(
  _previous: CartActionState,
  formData: FormData
): Promise<CartResult> {
  const input = parseAddForm(formData);
  if (!input.ok) return input;
  return run(() => cart.addProduct(input.value.productId));
}

export async function setQuantityAction(
  _previous: CartActionState,
  formData: FormData
): Promise<CartResult> {
  const input = parseQuantityForm(formData);
  if (!input.ok) return input;
  return run(() => cart.setQuantity(input.value.itemId, input.value.quantity));
}

export async function removeItemAction(
  _previous: CartActionState,
  formData: FormData
): Promise<CartResult> {
  const input = parseRemoveForm(formData);
  if (!input.ok) return input;
  return run(() => cart.removeItem(input.value.itemId));
}
