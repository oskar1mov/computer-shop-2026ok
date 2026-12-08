// Warstwa chroniona koszyka: najpierw tożsamość z sesji, potem walidacja, potem baza.
// Sposób odczytu sesji jest wstrzykiwany: aplikacja (data.ts) czyta nagłówki bieżącego
// żądania, testy podają własne nagłówki do TEGO SAMEGO auth.api.getSession.
// Moduł nie jest wystawiony do przeglądarki.
import type { PrismaClient } from "../generated/prisma/client.ts";
import { addOne, deleteItem, readCart, updateQuantity } from "./store.ts";
import { isValidId, isValidQuantity, MESSAGES } from "./validation.ts";
import type { CartErrors, CartResult, CartView } from "./types.ts";

export const LOGIN_REQUIRED = "Zaloguj się, aby korzystać z koszyka.";

export interface CartServiceDeps {
  prisma: PrismaClient;
  /** ID użytkownika ze zweryfikowanej sesji albo null */
  resolveUserId: () => Promise<string | null>;
}

export function createCartService({ prisma, resolveUserId }: CartServiceDeps) {
  async function asOwner(
    errors: CartErrors,
    operation: (ownerId: string) => Promise<CartResult>
  ): Promise<CartResult> {
    const ownerId = await resolveUserId(); // przy każdym wywołaniu, nie raz na moduł
    if (ownerId === null) return { ok: false, errors: { form: LOGIN_REQUIRED } };
    if (Object.keys(errors).length > 0) return { ok: false, errors };
    return operation(ownerId);
  }

  return {
    /** null = brak sesji; brak koszyka w bazie = pusty widok z sumą 0 */
    async getMyCart(): Promise<CartView | null> {
      const ownerId = await resolveUserId();
      return ownerId === null ? null : readCart(prisma, ownerId);
    },

    addProduct(productId: number): Promise<CartResult> {
      const errors: CartErrors = isValidId(productId) ? {} : { productId: MESSAGES.productId };
      return asOwner(errors, (ownerId) => addOne(prisma, ownerId, productId));
    },

    setQuantity(itemId: number, quantity: number): Promise<CartResult> {
      const errors: CartErrors = {};
      if (!isValidId(itemId)) errors.itemId = MESSAGES.itemId;
      if (!isValidQuantity(quantity)) errors.quantity = MESSAGES.quantity;
      return asOwner(errors, (ownerId) => updateQuantity(prisma, ownerId, itemId, quantity));
    },

    removeItem(itemId: number): Promise<CartResult> {
      const errors: CartErrors = isValidId(itemId) ? {} : { itemId: MESSAGES.itemId };
      return asOwner(errors, (ownerId) => deleteItem(prisma, ownerId, itemId));
    },
  };
}
