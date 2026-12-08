-- Lab 10: weryfikacja bazy po `scripts/db-deploy.sh` (tylko odczyt).
-- Uruchom w Neon -> SQL Editor (albo: psql "<adres>" -f scripts/verify-remote-db.sql).
-- Każde zapytanie zwraca kolumnę `ok` - wszystkie wiersze powinny mieć ok = true.

-- 1. Wersja serwera (wymagany PostgreSQL 17)
SELECT current_setting('server_version') AS wersja,
       current_setting('server_version_num')::int >= 170000 AS ok;

-- 2. Tabele katalogu, auth i koszyka (8) + historia migracji Prisma
SELECT t.name AS tabela, to_regclass(format('public.%I', t.name)) IS NOT NULL AS ok
FROM (VALUES ('Category'), ('Product'), ('user'), ('session'), ('account'),
             ('verification'), ('Cart'), ('CartItem'), ('_prisma_migrations')) AS t(name)
ORDER BY 1;

-- 3. Zastosowane migracje: obie zakończone, żadna nieudana/wycofana
SELECT migration_name, finished_at IS NOT NULL AND rolled_back_at IS NULL AS ok
FROM "_prisma_migrations" ORDER BY started_at;

-- 4. Ograniczenia CHECK (oczekiwane 8: 2 Category, 5 Product, 1 CartItem)
SELECT conrelid::regclass AS tabela, conname, true AS ok
FROM pg_constraint
WHERE contype = 'c' AND connamespace = 'public'::regnamespace
ORDER BY 1, 2;

SELECT count(*) AS liczba_check, count(*) = 8 AS ok
FROM pg_constraint
WHERE contype = 'c' AND connamespace = 'public'::regnamespace;

-- 5. Kolacja "C" kolumny Product.nameSortKey
SELECT collation_name, collation_name = 'C' AS ok
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'Product' AND column_name = 'nameSortKey';

-- 6. Unikalność koszyka (jeden koszyk na użytkownika, jedna pozycja na produkt)
SELECT indexname, true AS ok
FROM pg_indexes
WHERE schemaname = 'public' AND indexname IN ('Cart_userId_key', 'CartItem_cartId_productId_key')
ORDER BY 1;

-- 7. Relacje (klucze obce) i ich zachowanie przy usuwaniu
SELECT conrelid::regclass AS tabela, conname,
       CASE confdeltype WHEN 'c' THEN 'CASCADE' WHEN 'r' THEN 'RESTRICT' ELSE confdeltype::text END AS on_delete,
       true AS ok
FROM pg_constraint
WHERE contype = 'f' AND connamespace = 'public'::regnamespace
ORDER BY 1, 2;

-- 8. Dane katalogu po seedzie: 4 kategorie, 100 produktów, brak sierot
SELECT (SELECT count(*) FROM "Category") AS kategorie,
       (SELECT count(*) FROM "Product")  AS produkty,
       (SELECT count(*) FROM "Category") = 4 AND (SELECT count(*) FROM "Product") = 100 AS ok;

SELECT c.code, count(p.id) AS produkty, count(p.id) > 0 AS ok
FROM "Category" c LEFT JOIN "Product" p ON p."categoryId" = c.id
GROUP BY c.code ORDER BY c.code;

-- 9. Konta i koszyki (tylko liczby - bez danych osobowych)
SELECT (SELECT count(*) FROM "user") AS uzytkownicy,
       (SELECT count(*) FROM "session") AS sesje,
       (SELECT count(*) FROM "Cart") AS koszyki,
       (SELECT count(*) FROM "CartItem") AS pozycje,
       true AS ok;

-- 10. Prawa roli runtime (jeśli utworzona; patrz README "Prawa roli runtime")
SELECT r.rolname, has_table_privilege(r.rolname, 'public."CartItem"', 'INSERT,UPDATE,DELETE,SELECT') AS ok
FROM pg_roles r WHERE r.rolname = 'shop_runtime';
