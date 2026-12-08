// Konfiguracja WYŁĄCZNIE dla CLI Better Auth (npx --no-install auth generate --config auth.ts).
// Aplikacja używa lib/auth.ts. Bez adaptera aplikacji i bez importów "server-only".
import "dotenv/config";
import { betterAuth } from "better-auth";
import { createAuthOptions } from "./lib/auth-options.ts";

export const auth = betterAuth(createAuthOptions());
