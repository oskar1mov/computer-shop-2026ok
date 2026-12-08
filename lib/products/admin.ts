// Operacje zapisu dla LOKALNYCH skryptów i testów (Lab 08). Nie są wystawione w aplikacji:
// brak publicznego formularza/API bez autoryzacji (to zakres Lab 09).
import type { PrismaClient } from "../generated/prisma/client.ts";
import { MAX_PRODUCT_ID, parseProductId } from "./params.ts";

const AMOUNT_PATTERN = /^(0|[1-9][0-9]*)$/;

export function parseAmount(raw: unknown): number | null {
  if (typeof raw !== "string" || !AMOUNT_PATTERN.test(raw)) return null; // odrzuca też "-1"
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value > MAX_PRODUCT_ID) return null;
  return value;
}

/** Ustawia amount jednego produktu; wymaga dokładnie jednego zmienionego rekordu. */
export async function setProductAmount(
  prisma: PrismaClient,
  rawId: string,
  rawAmount: string
): Promise<{ id: number; before: number; after: number }> {
  const id = parseProductId(rawId);
  if (id === null) throw new Error(`Niepoprawne id produktu: "${rawId}".`);
  const amount = parseAmount(rawAmount);
  if (amount === null) {
    throw new Error(`Niepoprawny stan: "${rawAmount}" (dozwolone 0..${MAX_PRODUCT_ID}).`);
  }

  return prisma.$transaction(async (tx) => {
    const current = await tx.product.findUnique({ where: { id }, select: { amount: true } });
    const { count } = await tx.product.updateMany({ where: { id }, data: { amount } });
    if (count !== 1 || current === null) {
      throw new Error(`Oczekiwano zmiany dokładnie 1 rekordu, zmieniono ${count} (id=${id}).`);
    }
    return { id, before: current.amount, after: amount };
  });
}

/**
 * Rozszerzenie "Zapis współbieżny": atomowa rezerwacja `quantity` sztuk.
 * Jedno zapytanie UPDATE ... WHERE amount >= quantity - sprawdzenie i zmniejszenie stanu
 * odbywają się w tej samej instrukcji, więc dwie równoległe próby nie mogą obie przejść
 * (druga po zwolnieniu blokady wiersza widzi już nową wartość i nie spełnia warunku).
 */
export async function reserveStock(prisma: PrismaClient, id: number, quantity = 1): Promise<boolean> {
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error("Ilość musi być >= 1.");
  const { count } = await prisma.product.updateMany({
    where: { id, amount: { gte: quantity } },
    data: { amount: { decrement: quantity } },
  });
  return count === 1;
}
