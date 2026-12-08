// Ustawienia puli `pg` (Lab 10). Osobny moduł bez zależności, żeby dało się go
// testować jednostkowo (npm test) bez generowanego klienta i bazy.

export const DEFAULT_POOL_MAX = 3;

export type Env = Record<string, string | undefined>;

/** Ustawienia puli z wartości środowiska; błędna liczba to jawny błąd konfiguracji. */
export function poolOptions(env: Env = process.env) {
  const raw = env.DB_POOL_MAX;
  const max = raw === undefined || raw === "" ? DEFAULT_POOL_MAX : Number(raw);
  if (!Number.isInteger(max) || max < 1 || max > 20) {
    throw new Error("DB_POOL_MAX musi być liczbą całkowitą 1..20.");
  }
  return {
    // limit JEDNEJ instancji (procesu); instancji w chmurze może być wiele
    max,
    // krótko, bo funkcje serverless są usypiane; Fluid Compute czeka tyle przed zamrożeniem
    idleTimeoutMillis: 5_000,
    // darmowa baza może się wybudzać kilka sekund
    connectionTimeoutMillis: 10_000,
  };
}
