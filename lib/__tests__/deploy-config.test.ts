// Lab 10: konfiguracja wdrożenia bez bazy i bez sieci - adres Better Auth, zaufane
// źródła i limit puli połączeń.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAuthOptions, parseBaseURL } from "../auth-options.ts";
import { DEFAULT_POOL_MAX, poolOptions } from "../db-pool.ts";

const env = (overrides: Record<string, string | undefined> = {}) => ({
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "https://sklep-demo.vercel.app",
  GITHUB_CLIENT_ID: "id",
  GITHUB_CLIENT_SECRET: "secret",
  ...overrides,
});

test("BETTER_AUTH_URL: HTTPS na domenie, HTTP tylko na localhost", () => {
  assert.equal(parseBaseURL("https://sklep-demo.vercel.app"), "https://sklep-demo.vercel.app");
  assert.equal(parseBaseURL("http://localhost:3000"), "http://localhost:3000");
  assert.equal(parseBaseURL("http://127.0.0.1:3000"), "http://127.0.0.1:3000");
  assert.throws(() => parseBaseURL("http://sklep-demo.vercel.app"), /HTTPS/);
  assert.throws(() => parseBaseURL("https://sklep-demo.vercel.app/"), /originem/);
  assert.throws(() => parseBaseURL("https://sklep-demo.vercel.app/api/auth"), /originem/);
  assert.throws(() => parseBaseURL("sklep-demo.vercel.app"), /poprawnym/);
});

test("trustedOrigins: tylko konkretna domena produkcyjna, bez wildcardów", () => {
  const options = createAuthOptions(env());
  assert.equal(options.baseURL, "https://sklep-demo.vercel.app");
  assert.deepEqual(options.trustedOrigins, ["https://sklep-demo.vercel.app"]);
  assert.ok(options.trustedOrigins.every((o) => !o.includes("*")));
});

test("brak zmiennej lub za krótki sekret to jawny błąd (nie ciche undefined)", () => {
  assert.throws(() => createAuthOptions(env({ BETTER_AUTH_URL: undefined })), /BETTER_AUTH_URL/);
  assert.throws(() => createAuthOptions(env({ GITHUB_CLIENT_SECRET: "" })), /GITHUB_CLIENT_SECRET/);
  assert.throws(() => createAuthOptions(env({ BETTER_AUTH_SECRET: "krotki" })), /32 znaki/);
});

test("pula pg: mały domyślny limit, walidacja DB_POOL_MAX", () => {
  assert.equal(poolOptions({}).max, DEFAULT_POOL_MAX);
  assert.equal(poolOptions({ DB_POOL_MAX: "5" }).max, 5);
  for (const bad of ["0", "-1", "2.5", "abc", "21"]) {
    assert.throws(() => poolOptions({ DB_POOL_MAX: bad }), /DB_POOL_MAX/, bad);
  }
  assert.ok(poolOptions({}).idleTimeoutMillis <= 10_000);
});
