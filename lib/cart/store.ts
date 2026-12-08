// Operacje koszyka na bazie. `ownerId` pochodzi WYŁĄCZNIE z warstwy sesji (service.ts);
// tego modułu nie wywołuje się z danymi z przeglądarki. Bez "server-only", żeby testy
// i skrypt demo mogły go uruchomić na bazie testowej.
import type { Prisma, PrismaClient } from "../generated/prisma/client.ts";
import { buildCartView } from "./totals.ts";
import { MAX_QUANTITY } from "./validation.ts";
import type { CartResult, CartView } from "./types.ts";

export const ITEM_REFUSED = "Nie ma takiej pozycji w Twoim koszyku.";

const refuse = (errors: Extract<CartResult, { ok: false }>["errors"]): CartResult => ({
  ok: false,
  errors,
});

export async function readCart(prisma: PrismaClient, ownerId: string): Promise<CartView> {
  const rows = await prisma.cartItem.findMany({
    where: { cart: { userId: ownerId } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      quantity: true,
      product: { select: { id: true, name: true, image: true, price: true, amount: true } },
    },
  });
  return buildCartView(rows);
}

/**
 * UPDATE wiersza koszyka blokuje go do końca transakcji, więc mutacje jednego koszyka
 * wykonują się po kolei (także z dwóch urządzeń).
 */
async function lockCart(tx: Prisma.TransactionClient, ownerId: string): Promise<void> {
  await tx.cart.updateMany({ where: { userId: ownerId }, data: { updatedAt: new Date() } });
}

export async function addOne(
  prisma: PrismaClient,
  ownerId: string,
  productId: number
): Promise<CartResult> {
  return prisma.$transaction(async (tx) => {
    const exists = await tx.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!exists) return refuse({ productId: "Nie ma takiego produktu." });

    // Koszyk powstaje przy pierwszym zapisie. ON CONFLICT DO NOTHING: dwa równoległe
    // pierwsze dodania nie tworzą dwóch koszyków i nie kończą się błędem unikalności.
    await tx.cart.createMany({ data: [{ userId: ownerId }], skipDuplicates: true });
    await lockCart(tx, ownerId);
    const cart = await tx.cart.findUniqueOrThrow({
      where: { userId: ownerId },
      select: { id: true },
    });

    // Stan czytany PO uzyskaniu blokady koszyka.
    const { amount } = await tx.product.findUniqueOrThrow({
      where: { id: productId },
      select: { amount: true },
    });
    const limit = Math.min(MAX_QUANTITY, amount);
    if (limit < 1) return refuse({ productId: "Produkt jest niedostępny." });

    const created = await tx.cartItem.createMany({
      data: [{ cartId: cart.id, productId, quantity: 1 }],
      skipDuplicates: true,
    });
    if (created.count === 0) {
      // Warunkowa aktualizacja: sprawdzenie limitu i zwiększenie w jednej instrukcji.
      const updated = await tx.cartItem.updateMany({
        where: { cartId: cart.id, productId, quantity: { lt: limit } },
        data: { quantity: { increment: 1 } },
      });
      if (updated.count !== 1) {
        return refuse({
          productId:
            amount < MAX_QUANTITY
              ? `W koszyku jest już cały dostępny stan (${amount} szt.).`
              : `Osiągnięto limit ${MAX_QUANTITY} sztuk.`,
        });
      }
    }
    return { ok: true, message: "Dodano do koszyka." };
  });
}

export async function updateQuantity(
  prisma: PrismaClient,
  ownerId: string,
  itemId: number,
  quantity: number
): Promise<CartResult> {
  return prisma.$transaction(async (tx) => {
    await lockCart(tx, ownerId);
    // ID pozycji i właściciel w jednym warunku: cudza i nieistniejąca wyglądają tak samo.
    const own = { id: itemId, cart: { userId: ownerId } };
    const item = await tx.cartItem.findFirst({
      where: own,
      select: { product: { select: { amount: true } } },
    });
    if (!item) return refuse({ itemId: ITEM_REFUSED });
    const { amount } = item.product;
    if (quantity > amount) {
      return refuse({
        quantity:
          amount === 0
            ? "Produkt jest niedostępny - możesz tylko usunąć pozycję."
            : `Dostępne sztuki: ${amount}.`,
      });
    }
    const updated = await tx.cartItem.updateMany({ where: own, data: { quantity } });
    if (updated.count !== 1) return refuse({ itemId: ITEM_REFUSED });
    return { ok: true, message: "Zmieniono ilość." };
  });
}

export async function deleteItem(
  prisma: PrismaClient,
  ownerId: string,
  itemId: number
): Promise<CartResult> {
  return prisma.$transaction(async (tx) => {
    await lockCart(tx, ownerId);
    const deleted = await tx.cartItem.deleteMany({
      where: { id: itemId, cart: { userId: ownerId } },
    });
    if (deleted.count !== 1) return refuse({ itemId: ITEM_REFUSED });
    return { ok: true, message: "Usunięto pozycję." };
  });
}
