// Kontrakt danych produktu (Tabela 4.1, Lab 06). Pole `price` i `amount` to zawsze
// liczby całkowite: price w groszach, amount w sztukach - nie zamieniać na Float/Decimal.

export type ProductType = "cpu" | "gpu" | "ram" | "disk";

export const PRODUCT_TYPES: readonly ProductType[] = ["cpu", "gpu", "ram", "disk"];

export interface Product {
  id: number;
  code: string;
  name: string;
  type: ProductType;
  price: number;
  amount: number;
  description: string;
  date: string;
  image: string;
}

export type SortOrder = "name" | "newest";

export interface ProductCriteria {
  type?: ProductType;
  stock?: "available" | "unavailable";
  sort?: SortOrder;
}
