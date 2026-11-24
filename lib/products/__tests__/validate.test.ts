import { test } from "node:test";
import assert from "node:assert/strict";
import { validateProduct, validateProductList } from "../validate.ts";

const VALID = {
  id: 1,
  code: "ABCDEFGH12",
  name: "Testowy produkt",
  type: "cpu",
  price: 1000,
  amount: 5,
  description: "Opis.",
  date: "2026-01-01T00:00:00.000Z",
  image: "/images/products/cpu.webp",
};

test("akceptuje poprawny produkt", () => {
  assert.equal(validateProduct(VALID).valid, true);
});

test("odrzuca ujemną cenę", () => {
  const result = validateProduct({ ...VALID, price: -1 });
  assert.equal(result.valid, false);
});

test("odrzuca wartość 2147483648 w polu liczbowym", () => {
  assert.equal(validateProduct({ ...VALID, price: 2147483648 }).valid, false);
  assert.equal(validateProduct({ ...VALID, amount: 2147483648 }).valid, false);
  assert.equal(validateProduct({ ...VALID, id: 2147483648 }).valid, false);
});

test("odrzuca niepoprawną datę (parsowalny tekst spoza ISO)", () => {
  assert.equal(validateProduct({ ...VALID, date: "2026-13-40T99:99:99.000Z" }).valid, false);
  assert.equal(validateProduct({ ...VALID, date: "01/01/2026" }).valid, false);
});

test("odrzuca znak U+0000 w polu tekstowym", () => {
  const nul = String.fromCharCode(0);
  assert.equal(validateProduct({ ...VALID, name: `Zla${nul}nazwa` }).valid, false);
  assert.equal(validateProduct({ ...VALID, description: `Zly${nul}opis` }).valid, false);
});

test("akceptuje nazwę ze zwykłą spacją (spacja to nie U+0000)", () => {
  assert.equal(validateProduct({ ...VALID, name: "Intel Core i7" }).valid, true);
});

test("odrzuca nieznany typ produktu", () => {
  assert.equal(validateProduct({ ...VALID, type: "ssd" }).valid, false);
});

test("validateProductList wykrywa zduplikowane id", () => {
  const list = [VALID, { ...VALID, code: "ZZZZZZZZ99" }];
  const result = validateProductList(list);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("zduplikowane id")));
});

test("validateProductList wykrywa zduplikowany code", () => {
  const list = [VALID, { ...VALID, id: 2 }];
  const result = validateProductList(list);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("zduplikowany code")));
});
