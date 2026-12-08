# Lab 08 - ściąga do pokazania (PostgreSQL i Prisma)

## 1. Co dodano i w których plikach

- `compose.yaml` - usługa `postgres` (obraz `postgres:17`, kontener `lab08-ok-postgres`),
  port tylko `127.0.0.1:5433`, nazwany wolumen `lab08-ok-pgdata` na `/var/lib/postgresql/data`,
  healthcheck `pg_isready`; `docker/initdb/01-test-db.sql` tworzy bazę testową `shop_test`.
- `.env.example` (wartości zastępcze), `.env` (lokalny, w `.gitignore`); `"type": "module"`.
- `prisma.config.ts` (CLI: schemat, migracje, seed, `env("DATABASE_URL")`),
  `prisma/schema.prisma` (generator `prisma-client`, output `lib/generated/prisma`;
  modele `Category` 1-n `Product`), `prisma/migrations/*_catalog/migration.sql` z własnym SQL
  (CHECK, `COLLATE "C"`).
- `prisma/seed.ts` + `prisma/seed-catalog.ts` - walidacja pliku, upsert w jednej transakcji.
- `lib/db-client.ts` (fabryka klienta z `PrismaPg`), `lib/db.ts` (`server-only`, jedna
  instancja w `globalThis`), `lib/products/prisma-repository.ts` (where/orderBy z kryteriów),
  `lib/products/repository.ts` przełączony na bazę.
- Strony `(catalog)/page.tsx`, `[id]/page.tsx` + `generateMetadata`: `await connection()`;
  usunięte `generateStaticParams`/`dynamicParams` z Lab 07.
- `lib/products/admin.ts`, `scripts/set-amount.ts` (zmiana stanu), `scripts/reserve-race.ts`
  (rozszerzenie); `tests/integration/*.test.ts` - 13 testów na `shop_test`.

## 2. Jak uruchomić i co pokazać prowadzącemu

```bash
cp .env.example .env              # ustaw hasło w POSTGRES_PASSWORD i w obu URL
docker compose up -d --wait       # czeka na healthcheck (pg_isready)
docker compose ps                 # lab08-ok-postgres ... (healthy) 127.0.0.1:5433->5432
npm ci
npx --no-install prisma generate  # klient do lib/generated/prisma (nie jest w git)
npx --no-install prisma migrate deploy   # zapisane migracje (u mnie: "up to date")
npx --no-install prisma db seed   # 4 kategorie, 100 produktów
npm run lint && npm run test && npm run test:integration
npm run build && npm run start    # http://localhost:3000
```

Pokaz krok po kroku:
1. `docker compose ps`, `docker compose logs postgres` - gotowa baza.
2. Pokaż `migration.sql` - blok "Własny SQL": `COLLATE "C"` i CHECK.
3. Seed dwa razy - te same liczby (`Stan bazy: kategorie = 4, produkty = 100`).
   Porównanie u mnie: suma md5 całej tabeli Product przed i po drugim seedzie identyczna
   (`b9be3525c1e0068344a72ad2689b27a5`).
4. `/product-list/42` - "Niedostępny (0 szt.)". W terminalu: `npm run set-amount -- 42 7`
   -> odśwież: "Dostępny (7 szt.)", produkt 42 pojawia się w
   `/product-list?type=disk&stock=available` (20 -> 21 wyników).
5. `npm run set-amount -- 42 -1` -> "Błąd: Niepoprawny stan", kod wyjścia 1.
6. Zatrzymaj aplikację (Ctrl+C), `docker compose stop postgres`, `docker compose start postgres`,
   `npm run start` -> `/product-list/42` nadal 7 szt. (bez seeda).
7. Awaria: `docker compose stop postgres` przy działającej aplikacji -> katalog:
   "Coś poszło nie tak" (nie pusta lista), `/product-list/42`: "Nie udało się wczytać
   produktu" (HTTP 500, nie 404). `docker compose start postgres` -> działa bez restartu.
8. `npm run reserve-race` - rozszerzenie (dokładnie jedna rezerwacja z dwóch).
9. Po pokazie: `npm run set-amount -- 42 0` albo `npx --no-install prisma db seed`.

Wykonałem wszystkie te kroki 2026-12-01 na `npm run start` (curl + headless Chrome). Wyniki
w README. **Nie sprawdzałem interaktywnie** klikania przez `Link` w przeglądarce.

## 3. Odpowiedzi "Do wyjaśnienia"

**Kontener, wolumen, baza.** Kontener to uruchomiony proces serwera PostgreSQL z obrazu
`postgres:17` - można go zatrzymać, usunąć i utworzyć od nowa. Wolumen `lab08-ok-pgdata` to
trwały katalog z plikami danych, niezależny od kontenera (`stop`/`rm` go nie usuwa,
`down -v` tak). Baza (`shop`, `shop_test`) to logiczny obiekt wewnątrz serwera, w plikach wolumenu.

**`localhost` na hoście i w kontenerze.** Każdy kontener ma własny interfejs sieciowy.
Na hoście `localhost:5433` trafia w port opublikowany przez Dockera. Wewnątrz innego kontenera
`localhost` to on sam - tam łączymy się nazwą usługi `postgres:5432` w sieci Compose.

**Co potwierdza `pg_isready`?** Że serwer przyjmuje połączenia. Nie sprawdza hasła,
istnienia tabel, migracji ani danych - to robią `migrate status`, seed i testy.

**CLI, generator, adapter.** `prisma.config.ts` konfiguruje CLI (gdzie jest schemat i
migracje, jaki URL, jak uruchomić seed). Generator `prisma-client` tworzy typowany kod
klienta w `lib/generated/prisma`. Adapter `PrismaPg` jest używany w czasie działania: przez
sterownik `pg` wykonuje zapytania klienta na bazie.

**Dlaczego typy nie potwierdzają danych od użytkownika?** Typy TypeScript znikają po
kompilacji. URL, formularz czy JSON w czasie działania mogą zawierać cokolwiek - stąd
`parseProductId`, `parseCatalogParams`, `validateProductList` oraz CHECK w bazie.

**Jak sprawdzić, że moduł bazy nie trafia do przeglądarki?** `lib/db.ts` i
`repository.ts` mają `import "server-only"` (import w komponencie klienckim = błąd build).
Po `npm run build`: `grep -rl -E 'DATABASE_URL|PrismaPg|postgresql://' .next/static` -> 0 plików.
Hasła nie ma nigdzie w `.next`.

**Migracja vs generowanie klienta vs seed.** Migracja zmienia strukturę bazy (SQL w historii).
`generate` tworzy kod klienta ze schematu (nie łączy się z bazą). Seed wpisuje dane
demonstracyjne. Trzy niezależne kroki, każdy uruchamiany jawnie.

**Powtarzalność seeda.** Ten sam plik -> ten sam katalog, niezależnie od liczby uruchomień:
upsert po stabilnych kluczach (`Category.code`, `Product.id`), bez duplikatów, bez kasowania.

**Dlaczego transakcja nie zastępuje walidacji?** Transakcja gwarantuje "wszystko albo nic"
przy błędzie zapisu, ale zapisze poprawnie dane błędne merytorycznie, których baza nie zabrania
(np. data w złym formacie zamieniona przez `new Date`). Walidacja całego pliku przed zapisem
odrzuca je wcześniej i podaje czytelną listę błędów.

**Co zostaje kontraktem repozytorium po zmianie adaptera?** Te same metody
`getProducts(criteria)` / `getProductById(id)`, typ `Product` (type, cena w groszach, data ISO),
kolejność z remisami po id, `[]` dla pustego wyniku, `null` dla nieznanego id i odrzucona
Promise przy awarii. Test integracyjny porównuje oba adaptery w 30 kombinacjach filtrów.

**Które ograniczenia działają przy zapisie poza aplikacją?** CHECK (cena, stan, id > 0, format
kodu, niepusta nazwa, kody kategorii), UNIQUE (`code`), klucz obcy z `RESTRICT`, typ INTEGER
(górny zakres). Testy sprawdzają je surowym SQL z pominięciem walidatora (23514, 23505, 23503).

**Dlaczego poprawny zapis nie musi być od razu widoczny?** Jeśli strona została
prerenderowana albo zbuforowana (np. `generateStaticParams` z Lab 07: `x-nextjs-cache: HIT`,
`s-maxage=31536000`), serwer oddaje zapisany HTML zamiast czytać bazę. Dlatego w Lab 08
`connection()` wymusza odczyt przy każdym żądaniu i nie ma buforowania.

## 4. Prawdopodobne pytania prowadzącego

1. *Dlaczego `COLLATE "C"`?* - Domyślnie baza ma `en_US.utf8`; sprawdziłem, że daje inną
   kolejność (`a abc ąbc eclair éclair ...`) niż bajty UTF-8 (`a abc eclair ... ąbc łódź`).
   `"C"` = porównanie bajtowe, jak `Buffer.compare` z Lab 06.
2. *Po co indeksy?* - `categoryId` (filtr kategorii + sprawdzanie FK przy usuwaniu kategorii),
   `(nameSortKey, id)` i `(date DESC, id)` pasują dokładnie do obu `orderBy`. `code` ma już
   indeks z `@unique`. Przy 100 wierszach planer i tak może wybrać skan sekwencyjny.
3. *Dlaczego `id` bez autoincrement?* - Id pochodzą z JSON i są w URL (`/product-list/42`);
   nie tworzymy jeszcze nowych produktów, więc sekwencja niepotrzebna.
4. *`migrate dev` vs `migrate deploy`?* - `dev` (lokalnie): porównuje schemat, tworzy nowe
   migracje, może proponować reset. `deploy` (testy, inne maszyny): tylko stosuje zapisane
   migracje, nic nie tworzy. Testy integracyjne używają `deploy` na pustym schemacie.
5. *Dlaczego katalog przy awarii bazy ma HTTP 200, a szczegóły 500?* - Katalog ma
   `loading.tsx` (Suspense), więc streaming i nagłówki 200 idą przed błędem. Widok to i tak
   granica błędu, nie pusty wynik. Szczegóły nie mają loading, więc błąd jest przed streamingiem -> 500.

## 5. Prawdopodobne prośby "zmień to"

1. **Dodaj ograniczenie, np. cena <= 10 000 000 gr** - nowa migracja:
   `npx --no-install prisma migrate dev --create-only --name price_limit`, dopisz
   `ALTER TABLE "Product" ADD CONSTRAINT "product_price_max" CHECK ("price" <= 10000000);`,
   potem `npx --no-install prisma migrate dev`. Nie edytuj zastosowanej migracji `catalog`.
2. **Zmień nazwę kategorii** - `CATEGORY_NAMES` w `prisma/seed-catalog.ts`, potem
   `npx --no-install prisma db seed` (upsert zaktualizuje `name`).
3. **Pokaż inny produkt w teście trwałości** - `npm run set-amount -- <id> <stan>`, np. `3 5`
   (produkt 3 przejdzie z "Niedostępny" na "Dostępny (5 szt.)").
