#!/usr/bin/env bash
# Lab 10, rozszerzenie: backup i restore.
#
#   bash scripts/backup.sh local    # kopia lokalnej bazy aplikacji (kontener, $POSTGRES_DB)
#   bash scripts/backup.sh remote   # kopia zdalnej bazy (pyta o adres, ukryte wejście)
#
# 1. pg_dump (format custom) do backups/<źródło>-<czas>.dump  (katalog w .gitignore:
#    kopia zawiera e-maile i tokeny sesji - nigdy do repozytorium).
# 2. Odtworzenie WYŁĄCZNIE do odrębnej lokalnej bazy "lab08-ok-restore" w kontenerze
#    lab08-ok-postgres (usuwana i tworzona od nowa). Źródło jest tylko czytane;
#    nic nie jest odtwarzane do Production ani do bazy aplikacji.
# 3. Kontrola: migracje, katalog (liczby + suma kontrolna), CHECK-i, COLLATE "C",
#    relacje (brak sierot) i koszyki - porównanie źródło vs kopia.
#
# pg_dump/pg_restore/psql pochodzą z obrazu postgres:17 (kontener projektu, a dla kopii
# zdalnej - jednorazowy kontener lab08-ok-backup), więc wersja narzędzi zgadza się
# z serwerem 17. Na hoście nie są potrzebne.
set -euo pipefail
cd "$(dirname "$0")/.."

CONTAINER=lab08-ok-postgres
RESTORE_DB=lab08-ok-restore
mode="${1:-}"
case "$mode" in local|remote) ;; *) echo "Użycie: bash scripts/backup.sh local|remote" >&2; exit 2;; esac

if [ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null)" != "true" ]; then
  echo "Kontener $CONTAINER nie działa (npm run db:up)." >&2; exit 1
fi

# psql/pg_* w kontenerze projektu jako jego właściciel (gniazdo unix, bez hasła w poleceniu).
in_pg() { docker exec -i "$CONTAINER" sh -c "$1"; }
psql_db() { # $1 = baza lokalna, reszta = argumenty psql
  local db="$1"; shift
  docker exec -i -e PGDB="$db" "$CONTAINER" sh -c 'psql -v ON_ERROR_STOP=1 -X -q -U "$POSTGRES_USER" -d "$PGDB" "$@"' sh "$@"
}

mkdir -p backups
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
dump="backups/${mode}-${stamp}.dump"

# Zapytanie kontrolne: jedna linia "klucz=wartość" na metrykę (porównywane źródło vs kopia).
read -r -d '' CHECK_SQL <<'SQL' || true
\pset format unaligned
\pset tuples_only on
SELECT 'migracje=' || count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) FROM "_prisma_migrations";
SELECT 'kategorie=' || count(*) FROM "Category";
SELECT 'produkty=' || count(*) FROM "Product";
SELECT 'katalog_md5=' || md5(coalesce(string_agg(p.id || '|' || p.code || '|' || p.name || '|' || p."nameSortKey" || '|' || p.price || '|' || p.amount || '|' || c.code, ';' ORDER BY p.id), ''))
  FROM "Product" p JOIN "Category" c ON c.id = p."categoryId";
SELECT 'uzytkownicy=' || count(*) FROM "user";
SELECT 'sesje=' || count(*) FROM "session";
SELECT 'koszyki=' || count(*) FROM "Cart";
SELECT 'pozycje_koszyka=' || count(*) FROM "CartItem";
SELECT 'koszyki_md5=' || md5(coalesce(string_agg(ct."userId" || ':' || ci."productId" || 'x' || ci.quantity, ';' ORDER BY ct."userId", ci."productId"), ''))
  FROM "CartItem" ci JOIN "Cart" ct ON ct.id = ci."cartId";
SELECT 'check=' || count(*) FROM pg_constraint WHERE contype = 'c' AND connamespace = 'public'::regnamespace;
SELECT 'fk=' || count(*) FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace;
SELECT 'collation_nameSortKey=' || coalesce(collation_name, '(domyślna)') FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'Product' AND column_name = 'nameSortKey';
SELECT 'sieroty=' || (
    (SELECT count(*) FROM "CartItem" ci LEFT JOIN "Cart" c ON c.id = ci."cartId" WHERE c.id IS NULL)
  + (SELECT count(*) FROM "CartItem" ci LEFT JOIN "Product" p ON p.id = ci."productId" WHERE p.id IS NULL)
  + (SELECT count(*) FROM "Cart" c LEFT JOIN "user" u ON u.id = c."userId" WHERE u.id IS NULL)
  + (SELECT count(*) FROM "Product" p LEFT JOIN "Category" k ON k.id = p."categoryId" WHERE k.id IS NULL));
SQL

echo "== 1. pg_dump ($mode)"
if [ "$mode" = local ]; then
  in_pg 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-privileges' > "$dump"
  source_checks="$(printf '%s\n' "$CHECK_SQL" | docker exec -i "$CONTAINER" sh -c 'psql -v ON_ERROR_STOP=1 -X -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"')"
else
  if [ -z "${BACKUP_SOURCE_URL:-}" ]; then
    printf "Wklej adres bazy źródłowej (najlepiej bezpośredni; wejście ukryte): "
    IFS= read -rs BACKUP_SOURCE_URL; echo
  fi
  [ -n "$BACKUP_SOURCE_URL" ] || { echo "Brak adresu." >&2; exit 1; }
  case "$BACKUP_SOURCE_URL" in *sslmode=verify-full*) ;; *)
    echo "Adres zdalny musi mieć sslmode=verify-full (weryfikacja certyfikatu). Przerywam." >&2; exit 1;; esac
  # Obraz postgres:17 nie ma pakietu CA, więc libpq dostaje systemowy bundle macOS
  # (/etc/ssl/cert.pem, tylko do odczytu) jako sslrootcert - weryfikacja pozostaje pełna.
  case "$BACKUP_SOURCE_URL" in *sslrootcert=*) ;; *\?*) BACKUP_SOURCE_URL="${BACKUP_SOURCE_URL}&sslrootcert=/tmp/ca.pem";; *) BACKUP_SOURCE_URL="${BACKUP_SOURCE_URL}?sslrootcert=/tmp/ca.pem";; esac
  export BACKUP_SOURCE_URL
  # Jednorazowy kontener lab08-ok-backup (--rm). Adres przekazany zmienną środowiskową
  # (-e NAZWA), nie argumentem polecenia - nie widać go w `ps` hosta ani w historii powłoki.
  remote_pg() {
    docker run --rm -i --name lab08-ok-backup -e BACKUP_SOURCE_URL \
      -v /etc/ssl/cert.pem:/tmp/ca.pem:ro postgres:17 sh -c "$1"
  }
  remote_pg 'pg_dump "$BACKUP_SOURCE_URL" --format=custom --no-owner --no-privileges' > "$dump"
  source_checks="$(printf '%s\n' "$CHECK_SQL" | remote_pg 'psql "$BACKUP_SOURCE_URL" -v ON_ERROR_STOP=1 -X -q')"
  unset BACKUP_SOURCE_URL
fi
chmod 600 "$dump"
echo "Kopia: $dump ($(wc -c < "$dump" | tr -d ' ') B)"

echo "== 2. Odtworzenie do lokalnej bazy \"$RESTORE_DB\" (usuwana i tworzona od nowa)"
case "$RESTORE_DB" in lab08-ok-*) ;; *) echo "Odmowa: baza docelowa musi mieć prefiks lab08-ok-." >&2; exit 1;; esac
psql_db postgres -c "DROP DATABASE IF EXISTS \"$RESTORE_DB\" WITH (FORCE)" -c "CREATE DATABASE \"$RESTORE_DB\""
docker exec -i -e PGDB="$RESTORE_DB" "$CONTAINER" sh -c 'pg_restore -U "$POSTGRES_USER" -d "$PGDB" --no-owner --no-privileges --exit-on-error' < "$dump"

echo "== 3. Kontrola: źródło vs kopia"
restore_checks="$(printf '%s\n' "$CHECK_SQL" | psql_db "$RESTORE_DB")"
printf '%-32s %-34s %-34s %s\n' "metryka" "źródło" "kopia" "wynik"
status=0
while IFS='=' read -r key src; do
  dst="$(printf '%s\n' "$restore_checks" | grep "^${key}=" | cut -d= -f2-)"
  mark="OK"; [ "$src" = "$dst" ] || { mark="RÓŻNICA"; status=1; }
  printf '%-32s %-34s %-34s %s\n' "$key" "$src" "$dst" "$mark"
done <<< "$source_checks"

get() { printf '%s\n' "$restore_checks" | grep "^$1=" | cut -d= -f2-; }
[ "$(get produkty)" = 100 ] || { echo "Oczekiwano 100 produktów." >&2; status=1; }
[ "$(get kategorie)" = 4 ] || { echo "Oczekiwano 4 kategorii." >&2; status=1; }
[ "$(get check)" = 8 ] || { echo "Oczekiwano 8 ograniczeń CHECK." >&2; status=1; }
[ "$(get collation_nameSortKey)" = C ] || { echo "Brak COLLATE \"C\" na nameSortKey." >&2; status=1; }
[ "$(get sieroty)" = 0 ] || { echo "Znaleziono rekordy bez rodzica." >&2; status=1; }

# CHECK działa po odtworzeniu (zapis niepoprawnej ilości musi zostać odrzucony).
if psql_db "$RESTORE_DB" -c 'BEGIN; INSERT INTO "Category"(code, name) VALUES ($$xyz$$, $$x$$); ROLLBACK;' >/dev/null 2>&1; then
  echo "CHECK category_code_allowed NIE działa w kopii." >&2; status=1
else
  echo "CHECK w kopii odrzuca niepoprawny zapis: OK"
fi

if [ "$status" = 0 ]; then echo "WYNIK: kopia zgodna ze źródłem."; else echo "WYNIK: BŁĄD - patrz wyżej." >&2; fi
exit "$status"
