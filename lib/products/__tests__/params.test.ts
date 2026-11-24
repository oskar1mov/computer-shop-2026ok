import { test } from "node:test";
import assert from "node:assert/strict";
import {
  catalogHref,
  parseCatalogParams,
  parseProductId,
  toProductCriteria,
} from "../params.ts";

// ---- identyfikator produktu (Tabela 6.1: "Błędny lub nieistniejący id") ----

test("parseProductId akceptuje poprawne id 1..2147483647", () => {
  assert.equal(parseProductId("1"), 1);
  assert.equal(parseProductId("42"), 42);
  assert.equal(parseProductId("2147483647"), 2147483647);
});

test("parseProductId odrzuca niepoprawny format i zakres", () => {
  const invalid = [
    "abc",
    "12abc", // parseInt dałby 12
    "0",
    "-1",
    "01", // zero wiodące
    "+1",
    "1.0",
    "1e3",
    " 1",
    "1 ",
    "",
    "2147483648", // poza zakresem int32
    "9007199254740993", // poza bezpiecznym zakresem liczb JS
    "9".repeat(400), // Number() dałby Infinity
  ];
  for (const raw of invalid) {
    assert.equal(parseProductId(raw), null, `"${raw}" powinno zostać odrzucone`);
  }
});

test("parseProductId odrzuca wartości niebędące tekstem", () => {
  assert.equal(parseProductId(undefined), null);
  assert.equal(parseProductId(["1"]), null);
  assert.equal(parseProductId(1), null);
});

// ---- parametry katalogu (Tabela 4.1) ----

test("poprawna kombinacja trzech parametrów", () => {
  const result = parseCatalogParams({ type: "gpu", stock: "available", sort: "newest" });
  assert.deepEqual(result.params, { type: "gpu", stock: "available", sort: "newest" });
  assert.deepEqual(result.invalid, []);
});

test("brak parametrów -> wartości domyślne bez komunikatu", () => {
  const result = parseCatalogParams({});
  assert.deepEqual(result.params, { type: "all", stock: "all", sort: "name" });
  assert.deepEqual(result.invalid, []);
});

test("nieznana wartość -> domyślna + komunikat, pozostałe kryteria zachowane", () => {
  const result = parseCatalogParams({ type: "phone", stock: "available", sort: "name" });
  assert.deepEqual(result.params, { type: "all", stock: "available", sort: "name" });
  assert.deepEqual(result.invalid, ["type"]);
});

test("pusty tekst -> domyślna + komunikat", () => {
  const result = parseCatalogParams({ type: "cpu", stock: "", sort: "" });
  assert.deepEqual(result.params, { type: "cpu", stock: "all", sort: "name" });
  assert.deepEqual(result.invalid, ["stock", "sort"]);
});

test("powtórzony klucz -> domyślna + komunikat (przykład z instrukcji)", () => {
  // ?type=gpu&type=cpu&sort=newest
  const result = parseCatalogParams({ type: ["gpu", "cpu"], sort: "newest" });
  assert.deepEqual(result.params, { type: "all", stock: "all", sort: "newest" });
  assert.deepEqual(result.invalid, ["type"]);
});

test("nieznane nazwy parametrów są ignorowane", () => {
  const result = parseCatalogParams({ foo: "bar", page: ["1", "2"], sort: "newest" });
  assert.deepEqual(result.params, { type: "all", stock: "all", sort: "newest" });
  assert.deepEqual(result.invalid, []);
});

test("wielkość liter ma znaczenie (GPU to nieznana wartość)", () => {
  const result = parseCatalogParams({ type: "GPU" });
  assert.equal(result.params.type, "all");
  assert.deepEqual(result.invalid, ["type"]);
});

test("parseCatalogParams nie mutuje obiektu wejściowego", () => {
  const raw = Object.freeze({ type: Object.freeze(["gpu", "cpu"]) as unknown as string[], sort: "x" });
  const snapshot = JSON.stringify(raw);
  parseCatalogParams(raw);
  assert.equal(JSON.stringify(raw), snapshot);
});

test("toProductCriteria: 'all' oznacza brak filtra", () => {
  assert.deepEqual(toProductCriteria({ type: "all", stock: "all", sort: "name" }), { sort: "name" });
  assert.deepEqual(toProductCriteria({ type: "ram", stock: "unavailable", sort: "newest" }), {
    type: "ram",
    stock: "unavailable",
    sort: "newest",
  });
});

test("catalogHref pomija wartości domyślne", () => {
  assert.equal(catalogHref({ type: "all", stock: "all", sort: "name" }), "/product-list");
  assert.equal(
    catalogHref({ type: "gpu", stock: "available", sort: "newest" }),
    "/product-list?type=gpu&stock=available&sort=newest"
  );
});
