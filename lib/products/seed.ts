import type { Product, ProductType } from "./types.ts";

// Deterministyczny generator 100 produktów. Ten sam SEED zawsze daje ten sam zbiór -
// żadnego Math.random(). PRNG: mulberry32 (mała, jawna implementacja, bez zależności).
export const SEED = 20260601;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

const CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function makeCode(rng: () => number, used: Set<string>): string {
  let code: string;
  do {
    code = Array.from({ length: 10 }, () => pick(rng, CODE_ALPHABET.split(""))).join("");
  } while (used.has(code));
  used.add(code);
  return code;
}

const NAME_POOLS: Record<ProductType, readonly string[]> = {
  cpu: [
    "Procesor Ryzen 7",
    "procesor core i5",
    "PROCESOR THREADRIPPER",
    "Procesor Atom Energooszczędny",
    "Procesor Core i9 Extreme",
    "Procesor Żarłoczny X1",
    "Procesor Epyc Serwerowy",
    "Procesor Celeron Podstawowy",
  ],
  gpu: [
    "Karta graficzna RTX",
    "karta graficzna radeon",
    "KARTA GRAFICZNA QUADRO",
    "Karta graficzna Niskoprofilowa",
    "Karta graficzna Górnicza Specjalna",
    "Karta graficzna Arc Economiczna",
    "Karta graficzna Pracownia Graficzna",
    "Karta graficzna Łowca Klatek",
  ],
  ram: [
    "Pamięć RAM DDR5 16GB",
    "pamięć ram ddr4 8gb",
    "PAMIĘĆ RAM ECC SERWEROWA",
    "Pamięć RAM Niebieska Edycja",
    "Moduł pamięci Żółty Rdzeń",
    "Pamięć RAM Laptopowa SO-DIMM",
    "Pamięć RAM Czerwona Gamingowa",
    "Pamięć RAM Energooszczędna",
  ],
  disk: [
    "Dysk SSD NVMe 1TB",
    "dysk twardy hdd 2tb",
    "DYSK SSD SATA BUDŻETOWY",
    "Dysk Żelazny Archiwalny",
    "Dysk SSD Łamiący Rekordy",
    "Dysk Sieciowy NAS",
    "Dysk Zewnętrzny Przenośny",
    "Dysk SSD M.2 Ciche Chłodzenie",
  ],
};

const DESCRIPTIONS = [
  "Model polecany do zastosowań domowych.",
  "Wysoka wydajność przy rozsądnej cenie.",
  "Komponent z przeceny magazynowej.",
  "Produkt flagowy z bieżącej oferty.",
  "Rozwiązanie dla wymagających użytkowników.",
  "Wersja odświeżona, taka sama specyfikacja.",
];

// Stałe 6 rekordów wymagane przez instrukcję (Lab 06, p. 4): sprawdzają
// porównanie case-insensitive i rozstrzyganie remisów po id rosnąco.
// Patrz test w lib/products/__tests__/repository.test.ts - przy sortowaniu "name"
// klucz "łącznik" (UTF-8: 0xC5 0x82...) jest bajtowo WIĘKSZY niż ASCII "zeta",
// więc oczekiwana kolejność id to [1, 2, 5, 3, 4, 6], nie prosty ciąg 1..6.
const FIXTURE_PRODUCTS: Product[] = [
  { id: 2, code: "FXALFA0002", name: "ALFA", type: "cpu", price: 10000, amount: 5, description: "Rekord testowy.", date: "2026-01-01T10:00:00.000Z", image: "/images/products/cpu.svg" },
  { id: 1, code: "FXALFA0001", name: "alfa", type: "cpu", price: 10000, amount: 5, description: "Rekord testowy.", date: "2026-01-02T10:00:00.000Z", image: "/images/products/cpu.svg" },
  { id: 3, code: "FXBETA0003", name: "Beta", type: "gpu", price: 20000, amount: 0, description: "Rekord testowy.", date: "2026-01-03T10:00:00.000Z", image: "/images/products/gpu.svg" },
  { id: 4, code: "FXZETA0004", name: "Zeta", type: "ram", price: 30000, amount: 3, description: "Rekord testowy.", date: "2026-01-04T10:00:00.000Z", image: "/images/products/ram.svg" },
  { id: 5, code: "FXALFA0005", name: "Alfa", type: "disk", price: 40000, amount: 2, description: "Rekord testowy.", date: "2026-01-05T10:00:00.000Z", image: "/images/products/disk.svg" },
  { id: 6, code: "FXLACZ0006", name: "Łącznik", type: "cpu", price: 50000, amount: 1, description: "Rekord testowy.", date: "2026-01-06T10:00:00.000Z", image: "/images/products/cpu.svg" },
];

export function generateProducts(seed: number = SEED, count = 100): Product[] {
  const rng = mulberry32(seed);
  const usedCodes = new Set<string>(FIXTURE_PRODUCTS.map((p) => p.code));
  const products: Product[] = [...FIXTURE_PRODUCTS];
  const types = Object.keys(NAME_POOLS) as ProductType[];

  let nextId = 7;
  const remaining = count - FIXTURE_PRODUCTS.length;
  for (let i = 0; i < remaining; i++) {
    const type = types[i % types.length];
    const baseName = pick(rng, NAME_POOLS[type]);
    // kilka egzemplarzy tej samej nazwy z innym id (dodatkowe pary poza fixture)
    const suffix = i % 7 === 0 ? "" : ` ${randInt(rng, 100, 999)}`;
    const amount = i % 5 === 0 ? 0 : randInt(rng, 1, 250);
    const daysAgo = randInt(rng, 0, 900);
    const date = new Date(Date.UTC(2026, 0, 1) - daysAgo * 86400000).toISOString();

    products.push({
      id: nextId,
      code: makeCode(rng, usedCodes),
      name: `${baseName}${suffix}`,
      type,
      price: randInt(rng, 2000, 1500000),
      amount,
      description: pick(rng, DESCRIPTIONS),
      date,
      image: `/images/products/${type}.svg`,
    });
    nextId++;
  }

  return products;
}
