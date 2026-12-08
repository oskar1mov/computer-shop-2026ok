// Testy integracyjne repozytorium Prisma na osobnej bazie shop_test (Tabela 8.1 Lab 08).
// Uruchomienie: npm run test:integration  (wymaga: docker compose up -d --wait, .env)
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createPrismaClient } from "../../lib/db-client.ts";
import { createJsonProductRepository } from "../../lib/products/core.ts";
import { createPrismaProductRepository } from "../../lib/products/prisma-repository.ts";
import { reserveStock, setProductAmount } from "../../lib/products/admin.ts";
import { PRODUCT_TYPES, type Product, type ProductCriteria } from "../../lib/products/types.ts";
import { seedCatalog } from "../../prisma/seed-catalog.ts";
import {
  createTestClient,
  recreateSchemaFromMigrations,
  truncateCatalog,
} from "./test-db.ts";

const prisma = createTestClient();
const repo = createPrismaProductRepository(prisma);
let fileProducts: Product[] = [];

/** Kod błędu PostgreSQL (SQLSTATE) z wyjątku Prisma / adaptera pg. */
async function sqlState(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    const text = JSON.stringify(error, Object.getOwnPropertyNames(error as object));
    const match = text.match(/\b(23\d{3})\b/);
    return match ? match[1] : `nieznany: ${text.slice(0, 300)}`;
  }
  return "brak błędu";
}

before(async () => {
  fileProducts = JSON.parse(await readFile(new URL("../../data/products.json", import.meta.url), "utf8"));
  await recreateSchemaFromMigrations(prisma);
});

after(async () => {
  await prisma.$disconnect();
});

describe("migracje na pustej bazie", () => {
  test("schemat, CHECK, klucz obcy i COLLATE \"C\" pochodzą z historii migracji", async () => {
    const constraints = await prisma.$queryRaw<{ conname: string }[]>`
      select conname from pg_constraint
      where conrelid in ('"Product"'::regclass, '"Category"'::regclass) order by conname`;
    const names = constraints.map((c) => c.conname);
    for (const expected of [
      "product_price_nonnegative",
      "product_amount_nonnegative",
      "product_id_positive",
      "product_code_format",
      "Product_categoryId_fkey",
      "category_code_allowed",
    ]) {
      assert.ok(names.includes(expected), `brak ograniczenia ${expected}`);
    }
    const [col] = await prisma.$queryRaw<{ collation_name: string }[]>`
      select collation_name from information_schema.columns
      where table_name = 'Product' and column_name = 'nameSortKey'`;
    assert.equal(col.collation_name, "C");
  });
});

describe("seed", () => {
  test("dwukrotny seed: 4 kategorie, 100 produktów, te same wartości, brak duplikatów", async () => {
    await truncateCatalog(prisma);
    await seedCatalog(prisma, fileProducts);
    const first = await prisma.product.findMany({ orderBy: { id: "asc" } });
    await seedCatalog(prisma, fileProducts);
    const second = await prisma.product.findMany({ orderBy: { id: "asc" } });

    assert.equal(await prisma.category.count(), 4);
    assert.equal(second.length, 100);
    assert.deepEqual(second, first);
    const [p1] = second.filter((p) => p.id === 1);
    assert.equal(p1.code, "FXALFA0001");
    assert.equal(p1.price, 10000);
    assert.equal(p1.date.toISOString(), "2026-01-02T10:00:00.000Z");
  });

  test("niepoprawny plik: błąd przed zapisem, katalog bez zmian", async () => {
    const before = await prisma.product.count();
    const broken = structuredClone(fileProducts);
    broken[50].price = -1;
    await assert.rejects(seedCatalog(prisma, broken), /Niepoprawne dane/);
    assert.equal(await prisma.product.count(), before);
  });

  test("błąd zapisu w trakcie importu wycofuje całą transakcję", async () => {
    await truncateCatalog(prisma);
    const conflicting = structuredClone(fileProducts.slice(0, 10));
    // ten sam kod co produkt już zapisany pod innym id -> UNIQUE w bazie przy 10. rekordzie
    // (walidator listy tego nie widzi, bo duplikat dotyczy rekordu spoza importowanego pliku)
    await seedCatalog(prisma, [fileProducts[20]]);
    conflicting[9] = { ...conflicting[9], code: fileProducts[20].code };
    await assert.rejects(seedCatalog(prisma, conflicting));
    assert.equal(await prisma.product.count(), 1, "częściowy import nie może zostać w bazie");
  });
});

describe("repozytorium Prisma vs adapter JSON", () => {
  test("wszystkie kombinacje type x stock x sort dają tę samą kolejność id", async () => {
    await truncateCatalog(prisma);
    await seedCatalog(prisma, fileProducts);
    const json = createJsonProductRepository(fileProducts);
    let combinations = 0;
    for (const type of [undefined, ...PRODUCT_TYPES]) {
      for (const stock of [undefined, "available", "unavailable"] as const) {
        for (const sort of ["name", "newest"] as const) {
          const criteria: ProductCriteria = { type, stock, sort };
          const fromDb = await repo.getProducts(criteria);
          const fromJson = await json.getProducts(criteria);
          assert.deepEqual(fromDb, fromJson, `różnica dla ${JSON.stringify(criteria)}`);
          combinations++;
        }
      }
    }
    assert.equal(combinations, 30);
  });

  test("polskie znaki, wielkość liter, remisy i milisekundy - własny zestaw", async () => {
    await truncateCatalog(prisma);
    const base = { type: "cpu" as const, price: 100, amount: 1, description: "", image: "/images/products/cpu.svg" };
    const names = ["żaba", "Zebra", "ąbc", "abc", "ABC", "Łódź", "lodz", "Éclair", "eclair", "zz", "Ź", "a"];
    const fixture: Product[] = names.map((name, i) => ({
      ...base,
      id: 100 + i,
      code: `PLTEST${String(i).padStart(4, "0")}`,
      name,
      date: i % 3 === 0 ? "2026-03-01T12:00:00.123Z" : `2026-02-${String(10 + i).padStart(2, "0")}T08:30:15.007Z`,
    }));
    await seedCatalog(prisma, fixture);
    const json = createJsonProductRepository(fixture);
    for (const sort of ["name", "newest"] as const) {
      const dbIds = (await repo.getProducts({ sort })).map((p) => p.id);
      const jsonIds = (await json.getProducts({ sort })).map((p) => p.id);
      assert.deepEqual(dbIds, jsonIds, `kolejność ${sort}`);
    }
    // "abc"(103) i "ABC"(104) mają ten sam klucz -> remis po id; "a" przed "abc"
    const byName = (await repo.getProducts({ sort: "name" })).map((p) => p.name);
    assert.deepEqual(byName.slice(0, 3), ["a", "abc", "ABC"]);
    const product = await repo.getProductById(100);
    assert.equal(product?.date, "2026-03-01T12:00:00.123Z");
  });

  test("getProductById: stan zero, nieznane id i id spoza zakresu", async () => {
    await truncateCatalog(prisma);
    await seedCatalog(prisma, fileProducts);
    const zero = await repo.getProductById(3);
    assert.equal(zero?.amount, 0);
    assert.equal(zero?.type, "gpu");
    assert.equal(await repo.getProductById(2147483647), null);
    assert.equal(await repo.getProductById(0), null);
    assert.equal(await repo.getProductById(2147483648), null); // bez błędu ORM dla int32
    assert.equal(await repo.getProductById(Number.MAX_SAFE_INTEGER + 2), null);
  });
});

describe("zapis i ograniczenia bazy (z pominięciem walidatora)", () => {
  test("setProductAmount zapisuje trwale i odrzuca wartość ujemną", async () => {
    const result = await setProductAmount(prisma, "42", "7");
    assert.deepEqual(result, { id: 42, before: 0, after: 7 });
    const fresh = createTestClient(); // nowe połączenie - odczyt z bazy, nie z pamięci
    try {
      const stored = await fresh.product.findUnique({ where: { id: 42 } });
      assert.equal(stored?.amount, 7);
    } finally {
      await fresh.$disconnect();
    }
    await assert.rejects(setProductAmount(prisma, "42", "-1"), /Niepoprawny stan/);
    await assert.rejects(setProductAmount(prisma, "999999", "1"), /dokładnie 1 rekordu/);
  });

  test("CHECK: ujemna cena i stan odrzucone przez bazę (23514)", async () => {
    assert.equal(await sqlState(prisma.$executeRawUnsafe('UPDATE "Product" SET "amount" = -1 WHERE "id" = 1')), "23514");
    assert.equal(await sqlState(prisma.$executeRawUnsafe('UPDATE "Product" SET "price" = -5 WHERE "id" = 1')), "23514");
    assert.equal(await sqlState(prisma.product.update({ where: { id: 1 }, data: { amount: -3 } })), "23514");
  });

  test("UNIQUE: duplikat kodu odrzucony (23505)", async () => {
    const state = await sqlState(
      prisma.$executeRawUnsafe(
        `INSERT INTO "Product" ("id","code","name","nameSortKey","description","image","price","amount","date","categoryId")
         SELECT 5000, "code", 'x', 'x', '', '/x.svg', 1, 1, now(), "categoryId" FROM "Product" WHERE "id" = 1`
      )
    );
    assert.equal(state, "23505");
  });

  test("klucz obcy: nieistniejąca kategoria i usunięcie kategorii z produktami (23503)", async () => {
    const insert = sqlState(
      prisma.$executeRawUnsafe(
        `INSERT INTO "Product" ("id","code","name","nameSortKey","description","image","price","amount","date","categoryId")
         VALUES (5001, 'FKTEST0001', 'x', 'x', '', '/x.svg', 1, 1, now(), 9999)`
      )
    );
    assert.equal(await insert, "23503");
    assert.equal(await sqlState(prisma.$executeRawUnsafe(`DELETE FROM "Category" WHERE "code" = 'cpu'`)), "23503");
  });
});

describe("awaria bazy", () => {
  test("niedostępna baza odrzuca Promise - nie zwraca [] ani null", async () => {
    // port 1 na localhost: nic nie nasłuchuje -> błąd połączenia
    const dead = createPrismaClient("postgresql://shop:x@127.0.0.1:1/shop_test");
    const deadRepo = createPrismaProductRepository(dead);
    try {
      await assert.rejects(deadRepo.getProducts({}));
      await assert.rejects(deadRepo.getProductById(1));
    } finally {
      await dead.$disconnect();
    }
  });
});

describe("rozszerzenie: zapis współbieżny", () => {
  test("dwie równoległe rezerwacje ostatniej sztuki: dokładnie jedna się udaje", async () => {
    await prisma.product.update({ where: { id: 1 }, data: { amount: 1 } });
    const a = createTestClient();
    const b = createTestClient();
    try {
      for (let round = 0; round < 10; round++) {
        await prisma.product.update({ where: { id: 1 }, data: { amount: 1 } });
        const results = await Promise.all([reserveStock(a, 1), reserveStock(b, 1)]);
        assert.equal(results.filter(Boolean).length, 1);
        const after = await prisma.product.findUniqueOrThrow({ where: { id: 1 } });
        assert.equal(after.amount, 0);
      }
    } finally {
      await Promise.all([a.$disconnect(), b.$disconnect()]);
    }
  });
});
