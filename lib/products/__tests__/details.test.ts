import { test } from "node:test";
import assert from "node:assert/strict";
import { findProductByRawId, type ProductByIdReader } from "../details.ts";
import { productRepository } from "../core.ts";

function spyRepository(impl: ProductByIdReader["getProductById"]) {
  const calls: number[] = [];
  const repo: ProductByIdReader = {
    async getProductById(id) {
      calls.push(id);
      return impl(id);
    },
  };
  return { repo, calls };
}

test("niepoprawne id -> null BEZ zapytania do repozytorium", async () => {
  const { repo, calls } = spyRepository(async () => {
    throw new Error("repozytorium nie powinno być wywołane");
  });
  for (const raw of ["abc", "12abc", "0", "-1", "01", "2147483648", "9007199254740993"]) {
    assert.equal(await findProductByRawId(raw, repo), null);
  }
  assert.deepEqual(calls, []);
});

test("nieznane poprawne id -> null (widok braku produktu)", async () => {
  assert.equal(await findProductByRawId("2147483647", productRepository), null);
});

test("produkt ze stanem zero istnieje i jest zwracany", async () => {
  const product = await findProductByRawId("3", productRepository);
  assert.ok(product);
  assert.equal(product.amount, 0);
});

test("awaria repozytorium NIE zamienia się w null - wyjątek przechodzi dalej", async () => {
  const failure = new Error("symulowana awaria repozytorium");
  const { repo, calls } = spyRepository(async () => {
    throw failure;
  });
  await assert.rejects(findProductByRawId("1", repo), (err) => err === failure);
  assert.deepEqual(calls, [1]);
});
