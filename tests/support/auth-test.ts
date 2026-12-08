// TYLKO testy i skrypt demo, TYLKO baza shop_test. Aplikacja nie importuje tego pliku,
// więc nie jest to obejście logowania: tworzy fikcyjnych użytkowników i sesje przez
// wewnętrzny adapter biblioteki i podpisuje cookie losowym sekretem testowym.
import { createHmac, randomBytes } from "node:crypto";
import { createTestClient, recreateSchemaFromMigrations, testDatabaseUrl } from "../integration/test-db.ts";

export const TEST_ORIGIN = "http://localhost:3109";

/** Odtwarza schemat shop_test i ładuje prawdziwe lib/auth.ts skierowane na tę bazę. */
export async function setupTestAuth(origin = TEST_ORIGIN) {
  const url = testDatabaseUrl();
  const prisma = createTestClient();
  await recreateSchemaFromMigrations(prisma);

  const env = {
    DATABASE_URL: url,
    BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
    BETTER_AUTH_URL: origin,
    GITHUB_CLIENT_ID: "test-client-id",
    GITHUB_CLIENT_SECRET: "test-client-secret",
    BETTER_AUTH_TELEMETRY: "0",
  };
  Object.assign(process.env, env);
  const { auth } = await import("../../lib/auth.ts");
  const { prisma: appPrisma } = await import("../../lib/db.ts");
  const context = await auth.$context;
  const cookieName = context.authCookies.sessionToken.name;

  const signedCookie = (token: string, secret = env.BETTER_AUTH_SECRET) => {
    const signature = createHmac("sha256", secret).update(token).digest("base64");
    return `${cookieName}=${encodeURIComponent(`${token}.${signature}`)}`;
  };

  async function newSession(userId: string) {
    const session = await context.internalAdapter.createSession(userId);
    const cookie = signedCookie(session.token);
    return { token: session.token, cookie, headers: new Headers({ cookie }) };
  }

  async function newUser(name: string) {
    const user = await context.internalAdapter.createUser({
      name,
      email: `${randomBytes(6).toString("hex")}@example.test`,
      emailVerified: true,
    }, { method: "oauth" });
    return { id: user.id, ...(await newSession(user.id)) };
  }

  async function close() {
    await Promise.all([prisma.$disconnect(), appPrisma.$disconnect()]);
  }

  return { auth, prisma, env, cookieName, signedCookie, newSession, newUser, close };
}

export type TestAuth = Awaited<ReturnType<typeof setupTestAuth>>;
