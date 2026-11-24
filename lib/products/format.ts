// Pomocnik WYŁĄCZNIE do wyświetlania. `price` w całym cyklu pozostaje groszami (int) -
// ta funkcja tylko formatuje tekst, nie zmienia typu ani zakresu danych.
export function formatPriceZl(priceInGrosze: number): string {
  const zl = Math.floor(priceInGrosze / 100);
  const gr = priceInGrosze % 100;
  return `${zl},${gr.toString().padStart(2, "0")} zł`;
}

// Data produktu jest przechowywana jako ISO 8601 UTC z milisekundami (Lab 06).
// Do widoku pokazujemy ją w UTC, bez utraty milisekund: "2026-01-01 10:00:00.000 UTC".
export function formatDateUtc(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 23)} UTC`;
}
