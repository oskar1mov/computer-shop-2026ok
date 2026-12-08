// Testy integracyjne koszyka na bazie shop_test: prawdziwe auth.api.getSession
// (z podanymi nagłówkami), warstwa chroniona i PostgreSQL.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { createAuthOptions } from "../../lib/auth-options.ts";
import { createPrismaClient } from "../../lib/db-client.ts";
import { createCartService, LOGIN_REQUIRED } from "../../lib/cart/service.ts";
import { ITEM_REFUSED } from "../../lib/cart/store.ts";
import { seedCatalog } from "../../prisma/seed-catalog.ts";
import { setupTestAuth, TEST_ORIGIN, type TestAuth } from "../support/auth-test.ts";

// Osobne produkty testowe - katalog demonstracyjny nie jest zmieniany.
const PLENTY = 900001; // 200 szt.
const ONE = 900002; // 1 szt.
const NONE = 900003; // 0 szt.

describe("koszyk i kontrola dostępu", () => {
  let t: TestAuth;

  const serviceFor = (headers: Headers) =>
    createCartService({
      prisma: t.prisma,
      resolveUserId: async () => (await t.auth.api.getSession({ headers }))?.user.id ?? null,
    });

  const snapshot = async () => ({
    carts: await t.prisma.cart.findMany({ orderBy: { id: "asc" }, select: { id: true, userId: true } }),
    items: await t.prisma.cartItem.findMany({ orderBy: { id: "asc" } }),
  });

  async function userWithItem(name: string, productId = PLENTY) {
    const user = await t.newUser(name);
    const cart = serviceFor(user.headers);
    assert.equal((await cart.addProduct(productId)).ok, true);
    const itemId = (await cart.getMyCart())!.items[0].itemId;
    return { ...user, cart, itemId };
  }

  before(async () => {
    t = await setupTestAuth();
    const category = await t.prisma.category.create({ data: { code: "cpu", name: "Procesory" } });
    for (const [id, amount, price] of [[PLENTY, 200, 12345], [ONE, 1, 500], [NONE, 0, 700]]) {
      await t.prisma.product.create({
        data: {
          id, amount, price,
          code: `TEST${id}`, name: `Test ${id}`, nameSortKey: `test ${id}`, description: "",
          image: "/images/products/cpu.svg", date: new Date("2026-01-01T00:00:00.000Z"), categoryId: category.id,
        },
      });
    }
  });

  beforeEach(async () => {
    await t.prisma.user.deleteMany(); // kaskadowo sesje i koszyki w bazie TESTOWEJ
    await t.prisma.product.update({ where: { id: PLENTY }, data: { amount: 200, price: 12345 } });
  });

  after(async () => {
    await t.close();
  });

  test("nowy użytkownik: pusty koszyk, suma 0, odczyt nie tworzy rekordu", async () => {
    const a = await t.newUser("A");
    assert.deepEqual(await serviceFor(a.headers).getMyCart(), { items: [], totalQuantity: 0, total: 0 });
    assert.equal(await t.prisma.cart.count(), 0);
  });

  test("dodanie, ilość, usunięcie; suma z ceny serwera; stan produktu bez zmian", async () => {
    const a = await userWithItem("A");
    await a.cart.addProduct(PLENTY);
    let view = (await a.cart.getMyCart())!;
    assert.equal(view.items.length, 1);
    assert.equal(view.items[0].quantity, 2);
    assert.equal(view.total, 2 * 12345);
    await t.prisma.product.update({ where: { id: PLENTY }, data: { price: 100 } });
    assert.equal((await a.cart.getMyCart())!.total, 200);
    assert.equal((await a.cart.setQuantity(a.itemId, 99)).ok, true);
    assert.equal((await a.cart.getMyCart())!.totalQuantity, 99);
    const over = await a.cart.addProduct(PLENTY);
    assert.equal(over.ok, false, "limit 99");
    assert.equal((await a.cart.removeItem(a.itemId)).ok, true);
    view = (await a.cart.getMyCart())!;
    assert.deepEqual([view.items.length, view.total], [0, 0]);
    assert.equal((await t.prisma.product.findUniqueOrThrow({ where: { id: PLENTY } })).amount, 200);
  });

  test("błędne dane nie zmieniają koszyka", async () => {
    const a = await userWithItem("A");
    await t.prisma.product.update({ where: { id: PLENTY }, data: { amount: 5 } });
    const before = await snapshot();
    const attempts = [
      ...[0, -1, 1.5, 100, 6, NaN, "2" as unknown as number].map((q) => () => a.cart.setQuantity(a.itemId, q)),
      () => a.cart.addProduct(NONE),
      () => a.cart.addProduct(123456),
      () => a.cart.addProduct(0),
      () => a.cart.addProduct(2147483648),
      () => a.cart.removeItem(-5),
    ];
    for (const attempt of attempts) assert.equal((await attempt()).ok, false);
    assert.deepEqual(await snapshot(), before);
  });

  test("po spadku stanu pozycję można zmniejszyć lub usunąć", async () => {
    const a = await userWithItem("A");
    await a.cart.setQuantity(a.itemId, 10);
    await t.prisma.product.update({ where: { id: PLENTY }, data: { amount: 3 } });
    assert.equal((await a.cart.getMyCart())!.items[0].issue, "over_stock");
    assert.equal((await a.cart.addProduct(PLENTY)).ok, false);
    assert.equal((await a.cart.setQuantity(a.itemId, 3)).ok, true);
    await t.prisma.product.update({ where: { id: PLENTY }, data: { amount: 0 } });
    assert.equal((await a.cart.getMyCart())!.items[0].issue, "unavailable");
    assert.equal((await a.cart.removeItem(a.itemId)).ok, true);
  });

  test("A i B: cudze itemId = nieistniejące itemId, koszyk B bez zmian", async () => {
    const a = await userWithItem("A");
    const b = await userWithItem("B");
    const before = await snapshot();
    const missing = 2147483647;
    assert.deepEqual(await a.cart.setQuantity(b.itemId, 5), await a.cart.setQuantity(missing, 5));
    assert.deepEqual(await a.cart.setQuantity(b.itemId, 5), { ok: false, errors: { itemId: ITEM_REFUSED } });
    // także ilość ponad stan nie ujawnia informacji o cudzej pozycji
    await t.prisma.product.update({ where: { id: PLENTY }, data: { amount: 2 } });
    assert.deepEqual(await a.cart.setQuantity(b.itemId, 99), { ok: false, errors: { itemId: ITEM_REFUSED } });
    assert.deepEqual(await a.cart.removeItem(b.itemId), await a.cart.removeItem(missing));
    assert.deepEqual(await snapshot(), before);
    assert.deepEqual((await a.cart.getMyCart())!.items.map((i) => i.itemId), [a.itemId]);
  });

  test("brak sesji, fałszywy cookie, sesja usunięta lub wygasła: odmowa bez zmiany danych", async () => {
    const b = await userWithItem("B");
    const revoked = await t.newSession(b.id);
    await t.prisma.session.delete({ where: { token: revoked.token } });
    const expired = await t.newSession(b.id);
    await t.prisma.session.update({ where: { token: expired.token }, data: { expiresAt: new Date(Date.now() - 1000) } });

    const cases: [string, Headers][] = [
      ["brak cookie", new Headers()],
      ["wymyślony token", new Headers({ cookie: `${t.cookieName}=falszywy.falszywy` })],
      ["prawdziwy token bez podpisu", new Headers({ cookie: `${t.cookieName}=${b.token}` })],
      ["prawdziwy token, zły podpis", new Headers({ cookie: t.signedCookie(b.token, "inny-sekret-".repeat(4)) })],
      ["sesja usunięta z bazy", revoked.headers],
      ["sesja wygasła", expired.headers],
    ];
    const before = await snapshot();
    for (const [label, headers] of cases) {
      const cart = serviceFor(headers);
      assert.equal(await cart.getMyCart(), null, label);
      for (const result of [
        await cart.addProduct(PLENTY),
        await cart.setQuantity(b.itemId, 5),
        await cart.removeItem(b.itemId),
      ]) {
        assert.deepEqual(result, { ok: false, errors: { form: LOGIN_REQUIRED } }, label);
      }
    }
    assert.deepEqual(await snapshot(), before);
  });

  test("koszyk przetrwa wylogowanie i nową sesję", async () => {
    const a = await userWithItem("A");
    await t.prisma.session.deleteMany({ where: { userId: a.id } });
    assert.equal(await a.cart.getMyCart(), null);
    const again = serviceFor((await t.newSession(a.id)).headers);
    assert.equal((await again.getMyCart())!.totalQuantity, 1);
  });

  test("równoległe addProduct: +2, jeden koszyk i jedna pozycja (10 rund)", async () => {
    for (let round = 0; round < 10; round++) {
      const a = await t.newUser(`A${round}`);
      const cart = serviceFor(a.headers);
      const results = await Promise.all([cart.addProduct(PLENTY), cart.addProduct(PLENTY)]);
      assert.deepEqual(results.map((r) => r.ok), [true, true]);
      const view = (await cart.getMyCart())!;
      assert.deepEqual(view.items.map((i) => i.quantity), [2]);
      assert.equal(await t.prisma.cart.count({ where: { userId: a.id } }), 1);
    }
  });

  test("równoległe addProduct przy jednej wolnej sztuce: dokładnie jedno powodzenie", async () => {
    for (let round = 0; round < 10; round++) {
      // stan 1
      const a = await t.newUser(`S${round}`);
      const cart = serviceFor(a.headers);
      const results = await Promise.all([cart.addProduct(ONE), cart.addProduct(ONE)]);
      assert.deepEqual(results.map((r) => r.ok).sort(), [false, true]);
      assert.equal((await cart.getMyCart())!.totalQuantity, 1);
      // limit 99
      const b = await userWithItem(`L${round}`);
      await b.cart.setQuantity(b.itemId, 98);
      const atLimit = await Promise.all([b.cart.addProduct(PLENTY), b.cart.addProduct(PLENTY)]);
      assert.deepEqual(atLimit.map((r) => r.ok).sort(), [false, true]);
      assert.equal((await b.cart.getMyCart())!.totalQuantity, 99);
    }
  });

  test("SQL z pominięciem walidatora: CHECK 0 i 100, unikalność, Restrict i Cascade", async () => {
    const a = await userWithItem("A");
    const { cartId } = await t.prisma.cartItem.findUniqueOrThrow({ where: { id: a.itemId } });
    for (const q of [0, 100]) {
      await assert.rejects(
        t.prisma.$executeRaw`UPDATE "CartItem" SET quantity = ${q} WHERE id = ${a.itemId}`,
        /CartItem_quantity_check/
      );
      await assert.rejects(
        t.prisma.$executeRaw`INSERT INTO "CartItem" ("cartId", "productId", quantity) VALUES (${cartId}, ${ONE}, ${q})`,
        /CartItem_quantity_check/
      );
    }
    await assert.rejects(t.prisma.cartItem.create({ data: { cartId, productId: PLENTY, quantity: 1 } }), { code: "P2002" });
    await assert.rejects(t.prisma.cart.create({ data: { userId: a.id } }), { code: "P2002" });
    await assert.rejects(t.prisma.cart.create({ data: { userId: "nie-ma-takiego" } }), { code: "P2003" });
    await assert.rejects(t.prisma.$executeRaw`DELETE FROM "Product" WHERE id = ${PLENTY}`, /CartItem_productId_fkey/);
    await t.prisma.cart.delete({ where: { id: cartId } });
    assert.equal(await t.prisma.cartItem.count(), 0);
  });

  test("seed katalogu nie kasuje użytkowników, sesji ani koszyków", async () => {
    await userWithItem("A");
    const count = async () => [
      await t.prisma.user.count(), await t.prisma.session.count(),
      await t.prisma.cart.count(), await t.prisma.cartItem.count(),
    ];
    const before = await count();
    await seedCatalog(t.prisma, JSON.parse(await readFile("data/products.json", "utf8")));
    assert.deepEqual(await count(), before);
  });

  test("niedostępna baza daje błąd, nie pusty koszyk", async () => {
    const broken = createPrismaClient("postgresql://x:y@127.0.0.1:1/shop_test");
    const cart = createCartService({ prisma: broken, resolveUserId: async () => "ktos" });
    await assert.rejects(cart.getMyCart());
    await assert.rejects(cart.addProduct(PLENTY));
    await broken.$disconnect();
  });

  // ---- Rozszerzenie: sesje na wielu urządzeniach (prawdziwe endpointy Better Auth) ----

  const post = (path: string, cookie: string, origin = TEST_ORIGIN) =>
    t.auth.handler(
      new Request(`${TEST_ORIGIN}/api/auth/${path}`, {
        method: "POST",
        headers: { cookie, origin, "content-type": "application/json" },
        body: "{}",
      })
    );

  async function twoDevices() {
    const first = await userWithItem("A");
    const second = await t.newSession(first.id);
    const other = await userWithItem("B");
    return { first, second: { ...second, cart: serviceFor(second.headers) }, other };
  }

  test("sign-out kończy tylko bieżącą sesję", async () => {
    const { first, second } = await twoDevices();
    assert.equal((await post("sign-out", first.cookie)).status, 200);
    assert.equal(await first.cart.getMyCart(), null);
    assert.equal((await second.cart.getMyCart())!.totalQuantity, 1);
  });

  test("revoke-other-sessions zostawia bieżącą, odcina drugą", async () => {
    const { first, second, other } = await twoDevices();
    assert.equal((await post("revoke-other-sessions", first.cookie)).status, 200);
    assert.notEqual(await first.cart.getMyCart(), null);
    assert.equal(await second.cart.getMyCart(), null);
    assert.notEqual(await other.cart.getMyCart(), null, "sesja innego użytkownika zostaje");
  });

  test("revoke-sessions odcina wszystkie urządzenia, koszyk zostaje", async () => {
    const { first, second, other } = await twoDevices();
    assert.equal((await post("revoke-sessions", first.cookie)).status, 200);
    assert.equal(await first.cart.getMyCart(), null);
    assert.deepEqual(await second.cart.addProduct(PLENTY), { ok: false, errors: { form: LOGIN_REQUIRED } });
    assert.notEqual(await other.cart.getMyCart(), null);
    assert.equal(await t.prisma.session.count({ where: { userId: first.id } }), 0);
    assert.equal(await t.prisma.cartItem.count({ where: { cart: { userId: first.id } } }), 1);
  });

  test("obcy Origin nie może wylogować", async () => {
    const a = await userWithItem("A");
    assert.equal((await post("revoke-sessions", a.cookie, "https://zly.example")).status, 403);
    assert.notEqual(await a.cart.getMyCart(), null);
  });

  test("porównanie: z cookieCache unieważniona sesja nadal przechodzi", async () => {
    const options = createAuthOptions();
    const cached = betterAuth({
      ...options,
      session: { cookieCache: { enabled: true, maxAge: 300 } },
      database: prismaAdapter(t.prisma, { provider: "postgresql" }),
    });
    const a = await t.newUser("A");
    const first = await cached.api.getSession({ headers: a.headers, returnHeaders: true });
    const extra = first.headers.getSetCookie().map((c) => c.split(";")[0]);
    assert.ok(extra.some((c) => c.includes("session_data")));
    const headers = new Headers({ cookie: [a.cookie, ...extra].join("; ") });
    await t.prisma.session.deleteMany({ where: { userId: a.id } });
    assert.notEqual(await cached.api.getSession({ headers }), null, "cache nie widzi unieważnienia");
    assert.equal(await t.auth.api.getSession({ headers }), null, "aplikacja (cache wyłączony) odmawia");
  });
});
