// Wspólna funkcja klucza sortowania nazw (Lab 06): NFC -> małe litery -> NFC.
// Porównanie odbywa się bajtowo na UTF-8 (Buffer.compare), a nie według locale.
// Tę samą funkcję wykorzystują: adapter JSON, seed bazy (Lab 08) i testy.
export function nameSortKey(name: string): string {
  return name.normalize("NFC").toLowerCase().normalize("NFC");
}

export function compareNameKeys(a: string, b: string): number {
  return Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}
