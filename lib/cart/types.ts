// Typy koszyka widoczne dla widoku. Celowo bez userId, tokenów i rekordów auth.

export type CartLineIssue = "unavailable" | "over_stock" | null;

export interface CartLine {
  itemId: number;
  productId: number;
  name: string;
  image: string;
  /** grosze, z aktualnego rekordu produktu */
  unitPrice: number;
  quantity: number;
  /** grosze = unitPrice * quantity */
  lineTotal: number;
  /** aktualny stan magazynowy */
  stock: number;
  issue: CartLineIssue;
}

export interface CartView {
  items: CartLine[];
  totalQuantity: number;
  /** grosze */
  total: number;
}

export type CartErrorField = "productId" | "itemId" | "quantity" | "form";
export type CartErrors = Partial<Record<CartErrorField, string>>;

/** Kontrolowany wynik mutacji - błędy oczekiwane nie są wyjątkami. */
export type CartResult = { ok: true; message: string } | { ok: false; errors: CartErrors };
