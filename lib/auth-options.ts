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

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * BETTER_AUTH_URL musi być samym originem (bez ścieżki i "/" na końcu), a poza localhost -
 * HTTPS. Z niego Better Auth buduje callback OAuth (/api/auth/callback/github), wybiera
 * cookie z prefiksem __Secure- i flagą Secure oraz listę zaufanych źródeł (Origin).
 */
export function parseBaseURL(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("BETTER_AUTH_URL nie jest poprawnym adresem URL (np. https://sklep.vercel.app).");
  }
  if (url.origin !== value) {
    throw new Error("BETTER_AUTH_URL ma być samym originem, bez ścieżki i \"/\" na końcu.");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname))) {
    throw new Error("BETTER_AUTH_URL poza localhost musi używać HTTPS.");
  }
  return url.origin;
}

export function createAuthOptions(env: Env = process.env) {
  const secret = requireEnv("BETTER_AUTH_SECRET", env);
  if (secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET musi mieć co najmniej 32 znaki (openssl rand -base64 32).");
  }

  const baseURL = parseBaseURL(requireEnv("BETTER_AUTH_URL", env));

  return {
    secret,
    baseURL,
    // Jawnie tylko jeden, kontrolowany adres (ten sam co baseURL). Bez wildcardów typu
    // https://*.vercel.app - losowy adres Preview nie jest zaufanym źródłem.
    // Nie ustawiamy też zmiennej BETTER_AUTH_TRUSTED_ORIGINS (Better Auth by ją dołączył).
    trustedOrigins: [baseURL],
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
    // Ochrona state, CSRF i sprawdzanie Origin zostają domyślne (włączone). Cookie:
    // HttpOnly, SameSite=Lax, a przy https:// w baseURL także Secure i prefiks __Secure-.
  } satisfies BetterAuthOptions;
}
