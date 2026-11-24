import "server-only";

// Punkt wejścia dla aplikacji (Server Components, Route Handlers): opakowuje
// czystą logikę z ./core.ts importem "server-only", żeby próba użycia tego
// modułu w komponencie klienckim zakończyła się błędem kompilacji.
export { productRepository } from "./core.ts";
export type { Product, ProductCriteria } from "./types.ts";
