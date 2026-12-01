// Lokalna, kontrolowana zmiana stanu jednego produktu (Lab 08, test trwałości).
// Użycie: npm run set-amount -- <id> <amount>     np. npm run set-amount -- 42 7
import "dotenv/config";
import { createPrismaClient } from "../lib/db-client.ts";
import { setProductAmount } from "../lib/products/admin.ts";

const [rawId, rawAmount] = process.argv.slice(2);
const prisma = createPrismaClient(process.env.DATABASE_URL);

try {
  if (rawId === undefined || rawAmount === undefined) {
    throw new Error("Użycie: npm run set-amount -- <id> <amount>");
  }
  const result = await setProductAmount(prisma, rawId, rawAmount);
  console.log(`OK: produkt ${result.id}, amount ${result.before} -> ${result.after}.`);
} catch (error) {
  console.error("Błąd:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
