// Obliczanie wartości koszyka w całkowitych groszach (czysta funkcja).
import type { CartLine, CartLineIssue, CartView } from "./types.ts";

export interface CartRow {
  id: number;
  quantity: number;
  product: { id: number; name: string; image: string; price: number; amount: number };
}

function safe(value: number): number {
  if (!Number.isSafeInteger(value)) throw new Error("Wartość koszyka przekracza bezpieczny zakres.");
  return value;
}

export function buildCartView(rows: readonly CartRow[]): CartView {
  const items: CartLine[] = rows.map(({ id, quantity, product }) => {
    let issue: CartLineIssue = null;
    if (product.amount === 0) issue = "unavailable";
    else if (quantity > product.amount) issue = "over_stock";
    return {
      itemId: id,
      productId: product.id,
      name: product.name,
      image: product.image,
      unitPrice: product.price,
      quantity,
      lineTotal: safe(product.price * quantity),
      stock: product.amount,
      issue,
    };
  });
  return {
    items,
    totalQuantity: items.reduce((sum, line) => sum + line.quantity, 0),
    total: items.reduce((sum, line) => safe(sum + line.lineTotal), 0),
  };
}
