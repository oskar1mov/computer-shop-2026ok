import "server-only";

// Warstwa danych koszyka dla aplikacji. Żadna funkcja nie przyjmuje ID właściciela.
import { prisma } from "../db.ts";
import { getCurrentSession } from "../session.ts";
import { createCartService } from "./service.ts";

const cart = createCartService({
  prisma,
  // WŁAŚCICIEL KOSZYKA: wyłącznie z sesji zweryfikowanej po nagłówkach bieżącego żądania.
  resolveUserId: async () => (await getCurrentSession())?.user.id ?? null,
});

export const getMyCart = () => cart.getMyCart();
export const addProduct = (productId: number) => cart.addProduct(productId);
export const setQuantity = (itemId: number, quantity: number) => cart.setQuantity(itemId, quantity);
export const removeItem = (itemId: number) => cart.removeItem(itemId);
