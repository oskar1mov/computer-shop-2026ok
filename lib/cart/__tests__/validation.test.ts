import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidId, isValidQuantity, parseAddForm, parseQuantityForm, parseRemoveForm } from "../validation.ts";
import { buildCartView } from "../totals.ts";

const form = (entries: [string, string][]) => {
  const data = new FormData();
  for (const [k, v] of entries) data.append(k, v);
  return data;
};

test("ID i ilość: tylko bezpieczne liczby całkowite w zakresie", () => {
  for (const ok of [1, 2147483647]) assert.equal(isValidId(ok), true);
  for (const bad of [0, -1, 1.5, 2147483648, NaN, Infinity, "1", null, undefined]) {
    assert.equal(isValidId(bad), false, String(bad));
  }
  for (const ok of [1, 99]) assert.equal(isValidQuantity(ok), true);
  for (const bad of [0, -1, 1.5, 100, NaN, "5"]) assert.equal(isValidQuantity(bad), false, String(bad));
});

test("formularz ilości: błędne zapisy są odrzucane z komunikatem przy polu", () => {
  for (const q of ["0", "-1", "1.5", "100", "01", "1e1", " 2", "", "abc"]) {
    const result = parseQuantityForm(form([["itemId", "5"], ["quantity", q]]));
    assert.equal(result.ok, false, q);
    if (!result.ok) assert.ok(result.errors.quantity, q);
  }
  assert.deepEqual(parseQuantityForm(form([["itemId", "5"], ["quantity", "99"]])), {
    ok: true,
    value: { itemId: 5, quantity: 99 },
  });
});

test("zamknięty kontrakt: pole nadmiarowe, brakujące, powtórzone i nie-FormData", () => {
  const bad = [
    form([["productId", "1"], ["userId", "ktos-inny"]]),
    form([["productId", "1"], ["price", "1"]]),
    form([["productId", "1"], ["productId", "2"]]),
    form([]),
    { productId: "1" },
    null,
  ];
  for (const input of bad) assert.equal(parseAddForm(input).ok, false);
  assert.equal(parseRemoveForm(form([["itemId", "1"], ["cartId", "2"]])).ok, false);
  // pola dodawane przez React w formularzu bez JavaScriptu
  assert.equal(parseAddForm(form([["$ACTION_REF_1", ""], ["productId", "7"]])).ok, true);
});

test("sumy w groszach, oznaczenie braku i przekroczonego stanu", () => {
  const product = (id: number, price: number, amount: number) => ({ id, name: "x", image: "/x.svg", price, amount });
  const view = buildCartView([
    { id: 1, quantity: 99, product: product(1, 2147483647, 100) },
    { id: 2, quantity: 3, product: product(2, 10, 1) },
    { id: 3, quantity: 1, product: product(3, 5, 0) },
  ]);
  assert.equal(view.total, 99 * 2147483647 + 30 + 5);
  assert.equal(view.totalQuantity, 103);
  assert.deepEqual(view.items.map((i) => i.issue), [null, "over_stock", "unavailable"]);
  assert.deepEqual(buildCartView([]), { items: [], totalQuantity: 0, total: 0 });
});
