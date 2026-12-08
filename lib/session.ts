import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "./auth.ts";

/**
 * Sesja bieżącego żądania, zweryfikowana w bazie (cookieCache wyłączone).
 * `cache` z React łączy odczyty tylko w obrębie JEDNEGO renderowania - nic nie jest
 * współdzielone między żądaniami.
 */
export const getCurrentSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});
