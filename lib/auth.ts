import "server-only";

// Serwerowa instancja Better Auth: sesje, konta i użytkownicy w PostgreSQL przez ten sam
// klient Prisma co katalog (lib/db.ts) - bez drugiego klienta.
import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { createAuthOptions } from "./auth-options.ts";
import { prisma } from "./db.ts";

export const auth = betterAuth({
  ...createAuthOptions(),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
});
