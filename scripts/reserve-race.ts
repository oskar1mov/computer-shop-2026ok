// Rozszerzenie Lab 08 "Zapis współbieżny": dwie konkurencyjne próby pobrania ostatniej sztuki.
// Działa WYŁĄCZNIE na bazie testowej (TEST_DATABASE_URL, baza shop_test) i własnym rekordzie
// testowym - nie dotyka katalogu w bazie aplikacji.
// Użycie: npm run reserve-race
import "dotenv/config";
import { createPrismaClient } from "../lib/db-client.ts";
import { reserveStock } from "../lib/products/admin.ts";
import { nameSortKey } from "../lib/products/sort-key.ts";

const RACE_ID = 2000000001;
const url = process.env.TEST_DATABASE_URL;

if (!url || new URL(url).pathname !== "/shop_test") {
  console.error("TEST_DATABASE_URL musi wskazywać bazę shop_test. Przerywam.");
  process.exit(1);
}

// dwa osobne klienty = dwa niezależne połączenia, jak dwa równoległe żądania
const setup = createPrismaClient(url);
const clientA = createPrismaClient(url);
const clientB = createPrismaClient(url);

try {
  const [db] = await setup.$queryRaw<{ db: string }[]>`select current_database() as db`;
  if (db.db !== "shop_test") throw new Error(`Połączono z bazą ${db.db}, oczekiwano shop_test.`);

  const category = await setup.category.upsert({
    where: { code: "cpu" },
    create: { code: "cpu", name: "Procesory" },
    update: {},
  });
  const name = "Rekord testowy wyścigu";
  await setup.product.upsert({
    where: { id: RACE_ID },
    create: {
      id: RACE_ID, code: "RACETEST01", name, nameSortKey: nameSortKey(name), description: "",
      image: "/images/products/cpu.svg", price: 100, amount: 1, date: new Date(), categoryId: category.id,
    },
    update: { amount: 1 },
  });
  console.log("Stan początkowy: amount = 1");

  for (let round = 1; round <= 5; round++) {
    await setup.product.update({ where: { id: RACE_ID }, data: { amount: 1 } });
    const results = await Promise.all([reserveStock(clientA, RACE_ID), reserveStock(clientB, RACE_ID)]);
    const after = await setup.product.findUniqueOrThrow({ where: { id: RACE_ID }, select: { amount: true } });
    const wins = results.filter(Boolean).length;
    console.log(`Runda ${round}: wyniki prób = [${results.join(", ")}], udane: ${wins}, amount po: ${after.amount}`);
    if (wins !== 1 || after.amount !== 0) throw new Error("Oczekiwano dokładnie jednej udanej rezerwacji.");
  }
  console.log("OK: w każdej rundzie dokładnie jedna próba się udała, stan nigdy nie spadł poniżej 0.");
} catch (error) {
  console.error("Błąd:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await Promise.all([setup.$disconnect(), clientA.$disconnect(), clientB.$disconnect()]);
}
