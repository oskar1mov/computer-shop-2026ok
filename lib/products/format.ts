// Pomocnik WYŁĄCZNIE do wyświetlania. `price` w całym cyklu pozostaje groszami (int) -
// ta funkcja tylko formatuje tekst, nie zmienia typu ani zakresu danych.
export function formatPriceZl(priceInGrosze: number): string {
  const zl = Math.floor(priceInGrosze / 100);
  const gr = priceInGrosze % 100;
  return `${zl},${gr.toString().padStart(2, "0")} zł`;
}
