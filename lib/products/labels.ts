import type { ProductType } from "./types.ts";

// Etykiety wyświetlane użytkownikowi - wspólne dla katalogu i szczegółów produktu.
export const TYPE_LABELS: Record<ProductType, string> = {
  cpu: "Procesor",
  gpu: "Karta graficzna",
  ram: "Pamięć RAM",
  disk: "Dysk",
};

export const PARAM_LABELS = {
  type: "kategorii",
  stock: "dostępności",
  sort: "sortowania",
} as const;
