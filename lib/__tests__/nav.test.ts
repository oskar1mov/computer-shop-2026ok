import { test } from "node:test";
import assert from "node:assert/strict";
import { ariaCurrentFor, isActiveSection } from "../nav.ts";

test("strona główna jest aktywna tylko dla dokładnie '/'", () => {
  assert.equal(isActiveSection("/", "/"), true);
  assert.equal(isActiveSection("/product-list", "/"), false);
});

test("sekcja produktów: lista i szczegóły tak, podobny prefiks nie", () => {
  assert.equal(isActiveSection("/product-list", "/product-list"), true);
  assert.equal(isActiveSection("/product-list/5", "/product-list"), true);
  assert.equal(isActiveSection("/product-listing", "/product-list"), false);
  assert.equal(isActiveSection("/product-list-old/5", "/product-list"), false);
  assert.equal(isActiveSection("/about", "/product-list"), false);
});

test("aria-current: 'page' dla bieżącej strony, 'true' dla podstrony sekcji", () => {
  assert.equal(ariaCurrentFor("/product-list", "/product-list"), "page");
  assert.equal(ariaCurrentFor("/product-list/7", "/product-list"), "true");
  assert.equal(ariaCurrentFor("/basket", "/product-list"), undefined);
});
