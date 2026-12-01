// Seed bazy: npx --no-install prisma db seed  (uruchamiany jawnie, migracja go nie wywołuje).
// Źródło importu: data/products.json (100 produktów z Lab 06). Działający sklep czyta już z bazy.
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { createPrismaClient } from "../lib/db-client.ts";
import { seedCatalog } from "./seed-catalog.ts";

const prisma = createPrismaClient(process.env.DATABASE_URL);

try {
  const raw = JSON.parse(await readFile(new URL("../data/products.json", import.meta.url), "utf8"));
  const result = await seedCatalog(prisma, raw);
  const [categories, products] = await Promise.all([prisma.category.count(), prisma.product.count()]);
  console.log(
    `Seed OK: zapisano ${result.categories} kategorie i ${result.products} produktów. ` +
      `Stan bazy: kategorie = ${categories}, produkty = ${products}.`
  );
} catch (error) {
  console.error("Seed nie powiódł się:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
