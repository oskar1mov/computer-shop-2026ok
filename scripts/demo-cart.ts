// Demonstracja izolacji koszyków A/B.
//   npm run demo:cart              pełny scenariusz na bazie TESTOWEJ shop_test (fikcyjni A i B;
//                                  schemat shop_test jest odtwarzany)
//   npm run demo:cart -- --pokaz   tylko SELECT z bazy aplikacji (np. po teście w dwóch profilach)
// Nie wypisuje e-maili, tokenów ani haseł.
import "dotenv/config";
import { createPrismaClient, type PrismaClient } from "../lib/db-client.ts";
import { createCartService } from "../lib/cart/service.ts";
import { setupTestAuth } from "../tests/support/auth-test.ts";

async function showCarts(prisma: PrismaClient, title: string) {
  const rows = await prisma.$queryRaw`
    SELECT u.name AS uzytkownik, c.id AS "cartId", i.id AS "itemId", i."productId", i.quantity AS ilosc,
           p.price AS "cenaGr", (p.price::bigint * i.quantity)::int8::text AS "wartoscGr"
    FROM "user" u
    JOIN "Cart" c ON c."userId" = u.id
    LEFT JOIN "CartItem" i ON i."cartId" = c.id
    LEFT JOIN "Product" p ON p.id = i."productId"
    ORDER BY c.id, i.id`;
  console.log(`\n=== ${title} ===`);
  console.table(rows);
}

if (process.argv.includes("--pokaz")) {
  const prisma = createPrismaClient(process.env.DATABASE_URL);
  await showCarts(prisma, "Koszyki w bazie aplikacji (tylko odczyt)");
  await prisma.$disconnect();
} else {
  const t = await setupTestAuth();
  try {
    await t.prisma.user.deleteMany(); // baza testowa
    const category = await t.prisma.category.create({ data: { code: "cpu", name: "Procesory" } });
    for (const id of [900001, 900002]) {
      await t.prisma.product.create({
        data: {
          id, code: `TEST${id}`, name: `Test ${id}`, nameSortKey: `test ${id}`, description: "",
          image: "/images/products/cpu.svg", price: id - 890000, amount: 10, date: new Date(), categoryId: category.id,
        },
      });
    }
    const serviceFor = (headers: Headers) =>
      createCartService({
        prisma: t.prisma,
        resolveUserId: async () => (await t.auth.api.getSession({ headers }))?.user.id ?? null,
      });
    const a = await t.newUser("Użytkownik A");
    const b = await t.newUser("Użytkownik B");
    const cartA = serviceFor(a.headers);
    const cartB = serviceFor(b.headers);
    await cartA.addProduct(900001);
    await cartB.addProduct(900002);
    await cartB.addProduct(900002);
    await showCarts(t.prisma, "Przed atakiem (shop_test)");

    const foreignId = (await cartB.getMyCart())!.items[0].itemId;
    console.log(`\nA: setQuantity(${foreignId} [pozycja B], 9) ->`, await cartA.setQuantity(foreignId, 9));
    console.log(`A: removeItem(${foreignId} [pozycja B])    ->`, await cartA.removeItem(foreignId));
    console.log("A: removeItem(999999 [nie istnieje]) ->", await cartA.removeItem(999999));
    console.log("Bez sesji: removeItem                ->", await serviceFor(new Headers()).removeItem(foreignId));
    const forged = serviceFor(new Headers({ cookie: `${t.cookieName}=falszywy.podpis` }));
    console.log("Fałszywy cookie: removeItem          ->", await forged.removeItem(foreignId));
    await showCarts(t.prisma, "Po próbach - koszyk B bez zmian");

    console.log(`\nB: setQuantity(${foreignId}, 5) [właściciel] ->`, await cartB.setQuantity(foreignId, 5));
    await showCarts(t.prisma, "Po zmianie przez właściciela");
  } finally {
    await t.close();
  }
}
