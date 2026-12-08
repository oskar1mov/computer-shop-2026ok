// Test przeglądarkowy koszyka: dodanie, zmiana ilości, odrzucenie złej ilości, usunięcie
// oraz odmowa bez sesji. Tylko shop_test i lokalny `next start` (port 3111).
//
// Logowanie GitHub nie jest obchodzone w aplikacji: test zakłada w bazie TESTOWEJ
// użytkownika i sesję, a cookie podpisuje losowym sekretem przekazanym tylko temu
// procesowi serwera (ten sam format, jaki Better Auth ustawia po OAuth).
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { seedCatalog } from "../../prisma/seed-catalog.ts";
import { createTestClient, recreateSchemaFromMigrations, testDatabaseUrl } from "../integration/test-db.ts";

const PORT = 3111;
const ORIGIN = `http://localhost:${PORT}`;
const SECRET = randomBytes(32).toString("base64");
const COOKIE = "better-auth.session_token"; // http:// -> bez prefiksu __Secure-

const prisma = createTestClient();
let server: ChildProcess;
let log = "";
let productId = 0;
let sessionCookie = "";
let userId = "";

test.beforeAll(async () => {
  expect(existsSync(".next/BUILD_ID"), "Najpierw: npm run build").toBe(true);
  await recreateSchemaFromMigrations(prisma);
  await seedCatalog(prisma, JSON.parse(await readFile("data/products.json", "utf8")));
  productId = (await prisma.product.findFirstOrThrow({ where: { amount: { gte: 5 } }, orderBy: { id: "asc" } })).id;

  userId = randomBytes(12).toString("hex");
  await prisma.user.create({
    data: { id: userId, name: "Przegladarka-A", email: `${userId}@example.test`, emailVerified: true },
  });
  const token = randomBytes(24).toString("hex");
  await prisma.session.create({
    data: { id: randomBytes(12).toString("hex"), token, userId, expiresAt: new Date(Date.now() + 3600_000) },
  });
  const signature = createHmac("sha256", SECRET).update(token).digest("base64");
  sessionCookie = encodeURIComponent(`${token}.${signature}`);

  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      NODE_OPTIONS: "",
      DATABASE_URL: testDatabaseUrl(),
      BETTER_AUTH_URL: ORIGIN,
      BETTER_AUTH_SECRET: SECRET,
      GITHUB_CLIENT_ID: "test-client-id",
      GITHUB_CLIENT_SECRET: "test-client-secret",
      BETTER_AUTH_TELEMETRY: "0",
    },
  });
  server.stdout?.on("data", (d) => (log += d));
  server.stderr?.on("data", (d) => (log += d));
  for (let i = 0; ; i++) {
    try { await fetch(`${ORIGIN}/about`); break; } catch {
      if (i > 150) throw new Error(`Serwer nie wystartował:\n${log}`);
      await new Promise((r) => setTimeout(r, 200));
    }
  }
});

test.afterAll(async () => {
  server?.kill();
  await prisma.$disconnect();
});

const login = (context: BrowserContext) =>
  context.addCookies([{ name: COOKIE, value: sessionCookie, domain: "localhost", path: "/", httpOnly: true, sameSite: "Lax" }]);

// Klik dopiero po hydratacji (Server Action przez JS), inaczej formularz wysyła się natywnie.
const open = (page: Page, path: string) => page.goto(ORIGIN + path, { waitUntil: "networkidle" });

const items = () => prisma.cartItem.findMany({ where: { cart: { userId } } });

test("bez sesji: koszyk pokazuje logowanie, dodanie jest odrzucone", async ({ page }) => {
  await open(page, "/basket");
  await expect(page.getByText("Zaloguj się, aby zobaczyć swój koszyk.")).toBeVisible();

  await open(page, `/product-list/${productId}`);
  await page.getByRole("button", { name: /Dodaj do koszyka/ }).click();
  await expect(page.getByText("Zaloguj się, aby korzystać z koszyka.")).toBeVisible();
  expect(await prisma.cartItem.count()).toBe(0);
});

test("zalogowany: dodanie, zmiana ilości, zła ilość, usunięcie", async ({ page, context }) => {
  await login(context);

  await open(page, "/basket");
  await expect(page.getByText("Twój koszyk jest pusty.")).toBeVisible();

  await open(page, `/product-list/${productId}`);
  await page.getByRole("button", { name: /Dodaj do koszyka/ }).click();
  await expect(page.getByText("Dodano do koszyka.")).toBeVisible();
  expect((await items()).map((i) => i.quantity)).toEqual([1]);

  await open(page, "/basket");
  await page.getByRole("spinbutton", { name: "Ilość" }).fill("3");
  await page.getByRole("button", { name: /Zmień ilość/ }).click();
  await expect(page.getByText("Zmieniono ilość.")).toBeVisible();
  expect((await items())[0].quantity).toBe(3);

  // ilość spoza 1..99 - odmowa serwera, stan w bazie bez zmian
  await page.getByRole("spinbutton", { name: "Ilość" }).fill("0");
  await page.getByRole("button", { name: /Zmień ilość/ }).click();
  await expect(page.locator("#quantity-" + (await items())[0].id + "-error")).not.toBeEmpty();
  expect((await items())[0].quantity).toBe(3);

  await page.getByRole("button", { name: /Usuń:/ }).click();
  await expect(page.getByText("Twój koszyk jest pusty.")).toBeVisible();
  expect(await items()).toHaveLength(0);
});
