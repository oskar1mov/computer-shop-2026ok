// Wspólne ustawienia Better Auth (dostawca, sesje) dla runtime (lib/auth.ts) i CLI
// (auth.ts w katalogu głównym). Bez adaptera bazy i bez "server-only", bo CLI ładuje
// ten plik poza Next.js.
import type { BetterAuthOptions } from "better-auth";

type Env = Record<string, string | undefined>;

/** Brak zmiennej to jawny błąd konfiguracji, a nie `undefined` ukryte rzutowaniem. */
export function requireEnv(name: string, env: Env = process.env): string {
  const value = env[name];
  if (!value) throw new Error(`Brak zmiennej środowiskowej ${name} (patrz .env.example).`);
  return value;
}

export function createAuthOptions(env: Env = process.env) {
  const secret = requireEnv("BETTER_AUTH_SECRET", env);
  if (secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET musi mieć co najmniej 32 znaki (openssl rand -base64 32).");
  }

  return {
    secret,
    baseURL: requireEnv("BETTER_AUTH_URL", env),
    socialProviders: {
      github: {
        clientId: requireEnv("GITHUB_CLIENT_ID", env),
        clientSecret: requireEnv("GITHUB_CLIENT_SECRET", env),
        // Domyślne zakresy dostawcy to read:user i user:email - bez dostępu do repozytoriów.
      },
    },
    session: {
      // Każdy odczyt sesji sprawdza bazę, więc unieważnienie działa natychmiast.
      cookieCache: { enabled: false },
    },
    // Ochrona state, CSRF i sprawdzanie Origin zostają domyślne (włączone).
  } satisfies BetterAuthOptions;
}
