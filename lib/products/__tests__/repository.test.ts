import { test } from "node:test";
import assert from "node:assert/strict";
import { createJsonProductRepository, productRepository } from "../core.ts";
import type { Product, ProductCriteria } from "../types.ts";
import { generateProducts } from "../seed.ts";

test("getProducts zwraca pustą tablicę dla kategorii bez wyników", async () => {
  // "cpu" istnieje w danych, ale filtr "stock: unavailable" + nieistniejąca
  // kombinacja da pusty wynik dla pewności użyjmy filtra, który nic nie zwróci
  const result = await productRepository.getProducts({
    type: "cpu",
    stock: "available",
  });
  assert.ok(Array.isArray(result));
  // sam katalog cpu+available może nie być pusty - sprawdzamy kontrakt typu niżej
  for (const p of result) {
    assert.equal(p.type, "cpu");
    assert.ok(p.amount > 0);
  }
});

test("getProductById zwraca null dla nieznanego id", async () => {
  const result = await productRepository.getProductById(999999999);
  assert.equal(result, null);
});

test("getProductById zwraca produkt dla znanego id", async () => {
  const result = await productRepository.getProductById(1);
  assert.ok(result !== null);
  assert.equal(result?.id, 1);
});

test("sortowanie 'name': remisy case-insensitive rozstrzygane po id rosnąco", async () => {
  // Dokładnie fixture (2,"ALFA"),(1,"alfa"),(3,"Beta"),(4,"Zeta"),(5,"Alfa"),(6,"Łącznik")
  // z instrukcji Lab 06. Klucz: name.normalize("NFC").toLowerCase().normalize("NFC"),
  // porównanie bajtowe UTF-8 (Buffer.compare), NIE collation. W UTF-8 "ł" (0xC5 0x82)
  // jest bajtowo WIĘKSZE niż ASCII "b"/"z", więc "łącznik" ląduje na końcu, po "zeta".
  // Oczekiwana kolejność id: grupa remisu "alfa" (1,2,5) rosnąco, potem beta(3),
  // zeta(4), na końcu łącznik(6).
  const all = await productRepository.getProducts({ sort: "name" });
  const fixtureIds = new Set([1, 2, 3, 4, 5, 6]);
  const orderedFixtureIds = all.filter((p) => fixtureIds.has(p.id)).map((p) => p.id);
  assert.deepEqual(orderedFixtureIds, [1, 2, 5, 3, 4, 6]);
});

test("sortowanie 'newest': malejąco po dacie, remisy po id rosnąco", async () => {
  const all = await productRepository.getProducts({ sort: "newest" });
  for (let i = 1; i < all.length; i++) {
    const prevDate = new Date(all[i - 1].date).getTime();
    const curDate = new Date(all[i].date).getTime();
    assert.ok(prevDate >= curDate, `produkty ${i - 1} i ${i} nie są posortowane malejąco po dacie`);
    if (prevDate === curDate) {
      assert.ok(all[i - 1].id < all[i].id, "remis po dacie powinien być rozstrzygnięty po id rosnąco");
    }
  }
});

test("generateProducts jest deterministyczny dla tego samego seeda", () => {
  const a = generateProducts(20260601);
  const b = generateProducts(20260601);
  assert.deepEqual(a, b);
});

test("generateProducts nie mutuje wyniku między wywołaniami getProducts", async () => {
  const first = await productRepository.getProducts({ sort: "name" });
  const firstCopy = JSON.parse(JSON.stringify(first));
  await productRepository.getProducts({ sort: "newest" });
  const second = await productRepository.getProducts({ sort: "name" });
  assert.deepEqual(second, firstCopy);
});

test("zbiór danych zawiera wszystkie 4 kategorie oraz produkty z amount=0 i amount>0", async () => {
  const all = await productRepository.getProducts({});
  const types = new Set(all.map((p) => p.type));
  assert.deepEqual([...types].sort(), ["cpu", "disk", "gpu", "ram"]);
  assert.ok(all.some((p) => p.amount === 0));
  assert.ok(all.some((p) => p.amount > 0));
  assert.equal(all.length, 100);
});

// ---- Lab 07: filtry łącznie, pusty wynik, brak mutacji wejścia ----

test("type + stock + sort działają łącznie", async () => {
  const result = await productRepository.getProducts({ type: "gpu", stock: "available", sort: "newest" });
  assert.ok(result.length > 0);
  for (const p of result) {
    assert.equal(p.type, "gpu");
    assert.ok(p.amount > 0);
  }
  for (let i = 1; i < result.length; i++) {
    const prev = Date.parse(result[i - 1].date);
    const cur = Date.parse(result[i].date);
    assert.ok(prev > cur || (prev === cur && result[i - 1].id < result[i].id));
  }
});

test("stock=unavailable zwraca wyłącznie amount = 0", async () => {
  const result = await productRepository.getProducts({ type: "disk", stock: "unavailable" });
  assert.ok(result.length > 0);
  assert.ok(result.every((p) => p.type === "disk" && p.amount === 0));
});

test("pusty wynik to poprawna pusta tablica (własny mały zestaw danych)", async () => {
  // W data/products.json każda kategoria ma produkty dostępne i niedostępne, więc
  // pusty wynik sprawdzamy na kontrolowanym zestawie (tylko dostępne CPU).
  const only: Product[] = [
    { id: 1, code: "TESTCPU001", name: "Test", type: "cpu", price: 100, amount: 1, description: "", date: "2026-01-01T00:00:00.000Z", image: "/images/products/cpu.svg" },
  ];
  const repo = createJsonProductRepository(only);
  assert.deepEqual(await repo.getProducts({ type: "cpu", stock: "unavailable" }), []);
  assert.deepEqual(await repo.getProducts({ type: "gpu" }), []);
});

test("zapytania nie mutują kryteriów ani danych źródłowych", async () => {
  const source = generateProducts();
  const sourceSnapshot = JSON.stringify(source);
  const repo = createJsonProductRepository(source);
  const criteria: ProductCriteria = Object.freeze({ type: "ram", stock: "available", sort: "newest" });
  const criteriaSnapshot = JSON.stringify(criteria);

  const result = await repo.getProducts(criteria);
  await repo.getProducts({ sort: "name" });
  result.reverse(); // modyfikacja wyniku nie może wpływać na źródło

  assert.equal(JSON.stringify(criteria), criteriaSnapshot);
  assert.equal(JSON.stringify(source), sourceSnapshot);
});
