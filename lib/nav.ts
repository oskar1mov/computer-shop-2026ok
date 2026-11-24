// Czysta funkcja dopasowania aktywnej sekcji nawigacji (Lab 07, p. 5).
// Strona główna "/" - tylko dokładne dopasowanie. Pozostałe sekcje - sam adres sekcji
// albo jej podstrony, z dopasowaniem granicy segmentu: "/product-list/5" pasuje
// do "/product-list", ale "/product-listing" już nie.
export function isActiveSection(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Wartość aria-current: "page", gdy link wskazuje dokładnie bieżącą stronę,
 * "true", gdy bieżąca strona leży wewnątrz sekcji (np. szczegóły produktu),
 * undefined w pozostałych przypadkach.
 */
export function ariaCurrentFor(pathname: string, href: string): "page" | "true" | undefined {
  if (pathname === href) return "page";
  if (isActiveSection(pathname, href)) return "true";
  return undefined;
}
