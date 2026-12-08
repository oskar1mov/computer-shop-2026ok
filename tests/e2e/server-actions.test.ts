// Test wersji produkcyjnej: `npm run build`, potem `npm run test:e2e`.
// Uruchamia własny `next start` na porcie 3109 skierowany na bazę shop_test i wywołuje
// Server Actions zwykłymi żądaniami POST (bez przeglądarki), podmieniając dane wejściowe.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { seedCatalog } from "../../prisma/seed-catalog.ts";
import { setupTestAuth, TEST_ORIGIN, type TestAuth } from "../support/auth-test.ts";

type Fields = [string, string][];

const decode = (text: string) =>
  text.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Ukryte i zwykłe pola pierwszego formularza spełniającego warunek (tak jak bez JavaScriptu). */
function formFields(html: string, match: (names: string[]) => boolean): Fields {
  for (const [form] of html.matchAll(/<form[\s\S]*?<\/form>/g)) {
    const fields: Fields = [...form.matchAll(/<input[^>]*>/g)].map(([input]) => [
      decode(input.match(/ name="([^"]*)"/)?.[1] ?? ""),
      decode(input.match(/ value="([^"]*)"/)?.[1] ?? ""),
    ]);
    if (match(fields.map(([name]) => name))) return fields;
  }
  throw new Error("Nie znaleziono formularza w HTML.");
}

const withValues = (fields: Fields, values: Record<string, string>): Fields => [
  ...fields.filter(([name]) => !(name in values)),
  ...Object.entries(values),
];

describe("next start: strony i Server Actions", () => {
  let t: TestAuth;
  let server: ChildProcess;
  let log = "";
  const products: number[] = [];

  const get = async (path: string, cookie = "") => {
    const response = await fetch(TEST_ORIGIN + path, { headers: { cookie } });
    return { status: response.status, html: await response.text() };
  };

  /** POST na stronę, z której pochodzi formularz (akcje są rejestrowane per trasa). */
  async function submit(fields: Fields, cookie = "", origin = TEST_ORIGIN, path = "/basket") {
    const body = new FormData();
    for (const [name, value] of fields) body.append(name, value);
    const response = await fetch(TEST_ORIGIN + path, {
      method: "POST", headers: { cookie, origin }, body, redirect: "manual",
    });
    return { status: response.status, html: await response.text() };
  }

  const items = () => t.prisma.cartItem.findMany({ orderBy: { id: "asc" } });

  before(async () => {
    assert.ok(existsSync(".next/BUILD_ID"), "Najpierw: npm run build");
    await assert.rejects(fetch(TEST_ORIGIN), "Port 3109 jest zajęty.");
    t = await setupTestAuth();
    await seedCatalog(t.prisma, JSON.parse(await readFile("data/products.json", "utf8")));
    const found = await t.prisma.product.findMany({ where: { amount: { gte: 5 } }, orderBy: { id: "asc" }, take: 2 });
    products.push(...found.map((p) => p.id));

    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3109"], {
      env: { ...process.env, ...t.env, NODE_OPTIONS: "", NODE_ENV: "production" },
    });
    server.stdout?.on("data", (d) => (log += d));
    server.stderr?.on("data", (d) => (log += d));
    for (let i = 0; ; i++) {
      try { await fetch(TEST_ORIGIN + "/about"); break; } catch (error) {
        if (i > 100) throw new Error(`Serwer nie wystartował:\n${log}`, { cause: error });
        await new Promise((r) => setTimeout(r, 200));
      }
    }
  });

  after(async () => {
    server?.kill();
    await t?.close();
  });

  test("publiczny katalog, filtry i szczegóły działają bez logowania", async () => {
    for (const path of ["/", "/about", "/product-list", "/product-list?type=gpu&stock=available&sort=newest", "/product-list/3", "/order-history"]) {
      assert.equal((await get(path)).status, 200, path);
    }
    assert.equal((await get("/product-list/01")).status, 404);
    assert.match((await get("/order-history")).html, /nie została jeszcze zaimplementowana/);
    const basket = await get("/basket");
    assert.match(basket.html, /Zaloguj się, aby zobaczyć swój koszyk/);
    assert.match(basket.html, /Zaloguj przez GitHub/);
  });

  test("scenariusz A/B przez żądania POST", async () => {
    const a = await t.newUser("Uzytkownik-A");
    const b = await t.newUser("Uzytkownik-B");

    const productPage = `/product-list/${products[0]}`;
    const addForm = formFields((await get(productPage)).html, (n) => n.includes("productId"));
    const add = (fields: Fields, cookie = "") => submit(fields, cookie, TEST_ORIGIN, productPage);
    assert.equal((await add(addForm, a.cookie)).status, 200);
    await add(withValues(addForm, { productId: String(products[1]) }), b.cookie);
    const [itemA, itemB] = await items();
    assert.equal(itemA.productId, products[0]);
    assert.equal(itemB.productId, products[1]);

    const page = (await get("/basket", a.cookie)).html;
    assert.match(page, /Uzytkownik-A/);
    assert.ok(!page.includes(a.token) && !page.includes(b.token), "token sesji nie trafia do HTML");
    assert.ok(!page.includes(`href="/product-list/${products[1]}"`), "A nie widzi pozycji B");

    const quantityForm = formFields(page, (n) => n.includes("quantity"));
    const removeForm = formFields(page, (n) => n.includes("itemId") && !n.includes("quantity"));

    // kontrola pozytywna: żądanie naprawdę dociera do akcji
    await submit(withValues(quantityForm, { quantity: "3" }), a.cookie);
    assert.equal((await items())[0].quantity, 3);

    const before = await items();
    const foreign = await submit(withValues(quantityForm, { itemId: String(itemB.id), quantity: "4" }), a.cookie);
    assert.deepEqual(await items(), before, "cudze itemId: zmiana ilości");
    assert.equal(foreign.status, 200);
    await submit(withValues(removeForm, { itemId: String(itemB.id) }), a.cookie);
    assert.deepEqual(await items(), before, "cudze itemId: usunięcie");

    for (const quantity of ["0", "-1", "1.5", "100"]) {
      const bad = await submit(withValues(quantityForm, { quantity }), a.cookie);
      assert.match(bad.html, /Ilość musi być liczbą całkowitą/, quantity);
    }
    await submit(withValues(quantityForm, { quantity: "2", userId: b.id }), a.cookie);
    assert.deepEqual(await items(), before, "błędne dane i dopisany userId");

    await submit(withValues(quantityForm, { quantity: "5" }));
    await submit(removeForm);
    assert.match((await add(addForm)).html, /Zaloguj się, aby korzystać z koszyka/);
    await submit(removeForm, t.signedCookie(a.token, "zly-sekret-".repeat(4)));
    await submit(removeForm, `${t.cookieName}=falszywy`);
    await submit(removeForm, a.cookie, "https://zly.example");
    assert.deepEqual(await items(), before, "bez sesji, fałszywy cookie, obcy Origin");

    await t.prisma.session.deleteMany({ where: { userId: a.id } });
    await submit(removeForm, a.cookie);
    assert.deepEqual(await items(), before, "sesja unieważniona w bazie");
    assert.match((await get("/basket", a.cookie)).html, /Zaloguj się, aby zobaczyć swój koszyk/);

    // nowa sesja tego samego użytkownika: koszyk wraca, własne usunięcie działa
    const again = await t.newSession(a.id);
    await submit(removeForm, again.cookie);
    assert.deepEqual((await items()).map((i) => i.id), [itemB.id]);
  });

  test("start logowania: przekierowanie na GitHub z state i bez zakresu repo", async () => {
    const response = await fetch(`${TEST_ORIGIN}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { origin: TEST_ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ provider: "github", callbackURL: "/basket" }),
    });
    const url = new URL(((await response.json()) as { url: string }).url);
    assert.equal(url.host, "github.com");
    assert.ok(url.searchParams.get("state"));
    assert.equal(url.searchParams.get("redirect_uri"), `${TEST_ORIGIN}/api/auth/callback/github`);
    assert.match(url.searchParams.get("scope")!, /user:email/);
    assert.doesNotMatch(url.searchParams.get("scope")!, /repo/);
    const evil = await fetch(`${TEST_ORIGIN}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { origin: TEST_ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ provider: "github", callbackURL: "https://zly.example" }),
    });
    assert.equal(evil.status, 403);
  });
});
