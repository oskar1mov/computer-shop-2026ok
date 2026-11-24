// Jednorazowy skrypt: zapisuje deterministyczny zbiór 100 produktów do data/products.json.
// Uruchom: node scripts/generate-products.mts
import { writeFileSync } from "node:fs";
import { generateProducts } from "../lib/products/seed.ts";

const products = generateProducts();
writeFileSync(
  new URL("../data/products.json", import.meta.url),
  JSON.stringify(products, null, 2) + "\n",
  "utf8"
);
console.log(`Zapisano ${products.length} produktów do data/products.json`);
