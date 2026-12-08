#!/usr/bin/env bash
# Lab 10: kontrolowany etap bazodanowy dla WYBRANEGO środowiska (operator, ręcznie).
# NIE jest częścią `npm run build` ani wdrożenia Vercel.
#
#   bash scripts/db-deploy.sh
#
# 1. Pyta o BEZPOŚREDNI (nie pooled) adres bazy z prawami DDL - ukryte wejście, adres nie
#    trafia do historii powłoki, .env ani logów. (Albo: MIGRATE_DATABASE_URL w środowisku.)
# 2. Pokazuje cel połączenia BEZ hasła i sprawdza serwer (wersja, baza, rola).
# 3. Po potwierdzeniu "tak": prisma migrate deploy -> migrate status -> db seed.
# Nigdy: migrate dev, migrate reset, db push (blokuje je też prisma.config.ts).
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -z "${MIGRATE_DATABASE_URL:-}" ]; then
  printf "Wklej BEZPOŚREDNI adres bazy (postgresql://...; wejście ukryte): "
  IFS= read -rs MIGRATE_DATABASE_URL
  echo
fi
if [ -z "$MIGRATE_DATABASE_URL" ]; then echo "Brak adresu. Przerywam." >&2; exit 1; fi
export MIGRATE_DATABASE_URL

# --- cel połączenia bez hasła + kontrola serwera (Node + pg z projektu) ---
node --input-type=module - <<'EOF'
import pg from "pg";
const raw = process.env.MIGRATE_DATABASE_URL;
let url;
try { url = new URL(raw); } catch { console.error("Niepoprawny adres URL."); process.exit(1); }
if (!/^postgres(ql)?:$/.test(url.protocol)) { console.error("Oczekiwano postgresql://"); process.exit(1); }
const sslmode = url.searchParams.get("sslmode") ?? "(brak)";
const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
console.log("Cel połączenia (bez hasła):");
console.log(`  host:    ${url.hostname}:${url.port || "5432"}`);
console.log(`  baza:    ${url.pathname.slice(1) || "(domyślna)"}`);
console.log(`  rola:    ${decodeURIComponent(url.username)}`);
console.log(`  sslmode: ${sslmode}`);
console.log(`  hasło:   ${url.password ? "ustawione (ukryte)" : "BRAK"}`);
if (url.hostname.includes("-pooler")) {
  console.error("To adres POOLED (PgBouncer). Migracje wykonuj przez adres bezpośredni (bez -pooler).");
  process.exit(1);
}
if (!local && sslmode !== "verify-full") {
  console.error("Zdalna baza: ustaw sslmode=verify-full (weryfikacja certyfikatu). Przerywam.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: raw, connectionTimeoutMillis: 15000 });
try {
  await client.connect();
  const { rows: [r] } = await client.query(
    "select current_database() db, current_user usr, current_setting('server_version') ver, " +
    "current_setting('server_version_num')::int num, " +
    "(select count(*) from information_schema.tables where table_schema='public')::int tables"
  );
  console.log(`Serwer: PostgreSQL ${r.ver}; baza=${r.db}; rola=${r.usr}; tabel w public: ${r.tables}`);
  if (r.num < 170000) { console.error("Wymagany PostgreSQL 17+. Przerywam."); process.exit(1); }
} catch (e) {
  console.error(`Nie udało się połączyć (code=${e.code ?? "?"}): ${e.message.replace(raw, "<adres>")}`);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
EOF

echo
echo "Zostaną wykonane: prisma migrate deploy, prisma migrate status, prisma db seed."
printf "Czy to właściwa baza docelowa? Wpisz 'tak': "
read -r answer
if [ "$answer" != "tak" ]; then echo "Anulowano."; exit 1; fi

echo "== migrate deploy"
npx --no-install prisma migrate deploy
echo "== migrate status"
npx --no-install prisma migrate status
echo "== db seed (upsert: 4 kategorie, 100 produktów; konta, sesje i koszyki bez zmian)"
npx --no-install prisma db seed

unset MIGRATE_DATABASE_URL
echo "Gotowe. Sprawdź bazę: scripts/verify-remote-db.sql (Neon -> SQL Editor)."
