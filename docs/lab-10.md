# Lab 10 - ściąga: wdrożenie i utrzymanie

Szczegóły konfiguracji, procedury i wyniki: README, sekcja "Lab 10".

## Skrót

- Production: `https://<DOMENA>.vercel.app`, commit `<SHA>` z `main` (publikacja
  `npx vercel --prod` z lokalnego katalogu - bez repozytorium GitHub, uzgodnione).
- Aplikacja: Vercel, Node.js 24.x, Node.js Runtime, region `fra1`.
  Baza: Neon PostgreSQL 17, Frankfurt; runtime przez adres pooled, migracje przez direct.
- Kolejność: testy -> migracje (`scripts/db-deploy.sh`) -> publikacja -> odbiór.
- Rozszerzenia: backup/restore, pomiar wydajności, test przeglądarkowy (Playwright).

## Odpowiedzi "Do wyjaśnienia"

**Dlaczego build i migracja są różnymi operacjami?**
Build tworzy artefakt z kodu (Prisma Client + `next build`) i może się wykonać wiele razy,
na dowolnej maszynie, dla dowolnej gałęzi - powinien być powtarzalny i bez skutków
ubocznych. Migracja zmienia stan **współdzielonej** bazy: jest jednorazowa, nieodwracalna
przez ponowny build i wymaga roli z prawami DDL oraz bezpośredniego połączenia. Gdyby była
w buildzie, każde wdrożenie (także nieudane albo podgląd) mogłoby zmienić schemat
Production, a build potrzebowałby sekretów DDL. Dlatego `migrate deploy` + seed wykonuje
operator osobnym skryptem, przed publikacją, po sprawdzeniu celu połączenia. Do tego
`migrate deploy` **nie generuje** Prisma Client (to robi `prisma generate` w buildzie) i
**nie wykrywa pełnego driftu**: stosuje tylko brakujące pliki z `prisma/migrations` wg
tabeli `_prisma_migrations` (bez shadow database), ale nie porównuje rzeczywistego
schematu bazy ze `schema.prisma` ani z wynikiem migracji (ręczna zmiana w bazie
pozostanie niezauważona; do tego służy `migrate diff` / `migrate dev` na bazie roboczej).

**Co zmienia nowy deploy w stosunku do istniejących danych?**
Nic w bazie. Wdrożenie podmienia kod (funkcje i pliki statyczne) pod domeną; konta,
sesje, koszyki i katalog zostają w PostgreSQL. Dlatego koszyk przetrwa nowe wdrożenie i
rollback. Dane zmieniają tylko migracje i seed (osobny krok) oraz sama aplikacja w
trakcie działania. Zmiana `BETTER_AUTH_SECRET` przy nowym wdrożeniu unieważniłaby
podpisy cookie (wylogowanie wszystkich), ale nie usunie koszyków.

**Dlaczego wspólna baza Preview i Production może uszkodzić wydanie?**
Preview uruchamia nieprzejrzany kod (gałąź, PR - także z zewnątrz). Z dostępem do bazy
Production mógłby on zapisać/usunąć prawdziwe dane, wykonać migrację niezgodną z kodem
Production (np. usunąć kolumnę używaną przez działające wydanie) albo zająć limit
połączeń. Testowe zapisy mieszałyby się z danymi użytkowników. Dodatkowo podgląd
musiałby znać sekrety Production. Dlatego Preview jest wyłączone i nie dostaje zmiennych
Production; gdyby było potrzebne - osobna baza (np. gałąź Neon), osobna OAuth App i sekret.

**Dlaczego rollback kodu nie przywraca poprzedniego schematu?**
Rollback w Vercel tylko przełącza domenę na wcześniejszy artefakt kodu. Schemat i dane
żyją w bazie, poza wdrożeniem; zastosowanej migracji nikt nie cofa (Prisma nie generuje
migracji "down"). Stary kod trafia więc na nowy schemat: przy zmianach addytywnych zwykle
działa, przy destrukcyjnych - nie. Stąd: migracje typu expand/contract, kopia przed
zmianą destrukcyjną (`scripts/backup.sh remote`) i jawny plan odzyskania.

**Jak testy wykrywają utratę autoryzacji po przeniesieniu aplikacji do chmury?**
Automatyczne testy (`npm test`, integracyjne, e2e, Playwright) sprawdzają reguły:
właściciel z sesji, odmowa bez sesji, A nie zmienia pozycji B, `BETTER_AUTH_URL` musi być
HTTPS i originem, `trustedOrigins` bez wildcardów. Typowe błędy chmury (zły callback, brak
zmiennej, zły origin -> odrzucone Server Actions, cookie bez `Secure`, inny sekret) wychodzą
w odbiorze na stabilnej domenie: logowanie w czystym profilu, odświeżenie, wylogowanie i
próba zapisu starą sesją, dwa konta z podmianą `itemId`, POST bez sesji (oczekiwane
odmowy, nie 200). Brak zmiennej auth zatrzymuje już build (fail-fast, diagnoza 1).

## Tabela odbioru 7.1 (do wypełnienia na stabilnej domenie)

Wdrożenie: `<SHA>` na `https://<DOMENA>`; profil A: `<konto A>`, profil B: `<konto B / kolega>`
(w sprawozdaniu bez tokenów, cookies i danych drugiego konta).

| # | Scenariusz | Kroki | Oczekiwane | Wynik | Czas | Dowód |
|---|---|---|---|---|---|---|
| 1 | Katalog i szczegóły | `/product-list`; filtry `type`, `stock`, `sort=name/newest`; `/product-list/1`; `/product-list/999999`; obrazki | 100 produktów; filtry/sortowanie jak Lab 06-08; ceny w zł z groszy; obrazy się ładują; nieistniejące ID -> 404 | | | |
| 2 | Logowanie i sesja | profil A, czysty: "Zaloguj przez GitHub" -> powrót na `https://<DOMENA>`; F5; wyloguj; ponowienie zapisu starą kartą | powrót na stabilną domenę; F5 nie wylogowuje; po wylogowaniu stara sesja nie zapisuje (komunikat logowania) | | | |
| 3 | Trwałość koszyka | dodaj, zmień ilość, usuń; wyloguj/zaloguj; nowe wdrożenie | operacje działają; koszyk po ponownym logowaniu i po nowym wdrożeniu ten sam; w bazie (SQL `CartItem` count) zgodnie | | | |
| 4 | Izolacja | A i B w osobnych profilach; A: DevTools -> zmień ukryte `itemId` na pozycję B -> "Zmień"/"Usuń" | A nie widzi i nie zmienia pozycji B; właściciel z sesji; pozycja B w bazie bez zmian | | | |
| 5 | Walidacja zapisu | ilość 0, 100, tekst; ilość > stan; POST bez cookie (`curl`); cena | odmowa z komunikatem; brak zmian w bazie; suma liczona na serwerze | | | |
| 6 | Ponowna publikacja | drobna zmiana UI -> commit -> `npx vercel --prod` (nowe SHA) | katalog, logowanie, zapis działają; nadal 100 produktów i 4 kategorie (brak duplikatów) | | | |
| 7 | Nowy użytkownik | pierwsze logowanie konta B | pusty koszyk, suma 0,00 zł, brak błędu | | | |
| 8 | Nieznany URL i historia | `/nie-ma-takiej-strony`; `/order-history` | własny widok 404 z linkiem powrotu; placeholder historii | | | |
| 9 | Błędy serwera | Vercel -> Logs (Error) po odbiorze | brak nieoczekiwanych 500; logi bez sekretów | | | |
| 10 | Rollback | `npx vercel rollback` -> sprawdź UI i koszyk -> `npx vercel promote <nowe>` | poprzednia wersja UI, koszyk zachowany; powrót do nowej | | | |

Kontrola bazy po zapisach (Neon SQL Editor, tylko liczby):
`SELECT (SELECT count(*) FROM "Product") p, (SELECT count(*) FROM "Cart") c, (SELECT count(*) FROM "CartItem") i;`

## Diagnoza problemu

### Diagnoza 1 - kontrolowany eksperyment: brak zmiennej środowiskowej (lokalnie)

Czysta kopia projektu w katalogu tymczasowym, plik `.env` z wartościami przykładowymi
z `.env.example` (bez prawdziwych sekretów), z usuniętym `BETTER_AUTH_SECRET` - tak jak
zapomniana zmienna w Vercel.

- **Objaw:** `npm run build` kończy się błędem:
  `Error: Failed to collect configuration for /api/auth/[...all]` ->
  `[cause]: Error: Brak zmiennej środowiskowej BETTER_AUTH_SECRET (patrz .env.example).`
  (w Vercel: wdrożenie w stanie "Error", Build Logs z tym samym komunikatem; domena dalej
  wskazuje poprzednie działające wdrożenie).
- **Przyczyna:** `createAuthOptions()` wymaga zmiennej (`requireEnv`) w momencie ładowania
  modułu `lib/auth.ts`; Next.js ładuje Route Handler `/api/auth/[...all]` przy zbieraniu
  konfiguracji tras w buildzie. Brak zmiennej -> jawny wyjątek (bez wartości w logu).
  Analogicznie brak `DATABASE_URL` zatrzymuje `prisma generate` (`PrismaConfigEnvError`).
- **Zmiana:** przywrócenie zmiennej (w Vercel: `npx vercel env add BETTER_AUTH_SECRET
  production` + **nowe** wdrożenie, bo zmienne działają od następnego wdrożenia).
- **Ponowny test:** `npm run build` -> OK; `next start`: `/`, `/about`, `/basket`,
  `/api/auth/get-session` -> 200.
- **Wniosek:** fail-fast w buildzie jest lepszy niż aplikacja, która startuje i zwraca 500
  przy pierwszym logowaniu.

### Diagnoza 2 - rzeczywista naprawa: dwie pule połączeń na proces (pomiar)

- **Objaw:** `npm run bench`, część HTTP, `DB_POOL_MAX=3`: `pg_stat_activity` pokazywało
  maksymalnie **6** połączeń jednego procesu `next start` (oczekiwane <= 3).
- **Przyczyna:** `lib/db.ts` zapisywał klienta w `globalThis` tylko poza produkcją. W
  buildzie produkcyjnym strony, Route Handlery i Server Actions są w różnych bundlach, z
  których każdy ma własną kopię modułu -> dwa `PrismaClient` i dwie pule w jednym
  procesie. W chmurze podwaja to zużycie limitu połączeń na instancję.
- **Zmiana:** `lib/db.ts` - `globalThis.prisma ??= createPrismaClient(...)` zawsze (jedna
  pula na proces), komentarz z uzasadnieniem.
- **Ponowny test:** `npm run build && npm run bench` -> max **3** połączenia, po 6 s
  bezczynności 0, błędy 0; testy integracyjne 30/30, e2e 3/3, Playwright 2/2.

### Diagnoza 3 - kontrolowany eksperyment: niedostępna baza (lokalnie, bez wspólnej bazy)

Ta sama czysta kopia, `DATABASE_URL` wskazujący nieistniejącą bazę: `/api/products` -> 503
`{"error":"Katalog jest chwilowo niedostępny."}`, log
`[api/products] odczyt katalogu nie powiódł się (code=P1000)` - bez adresu, hasła i SQL;
strony statyczne (`/about`) dalej 200, nieznany URL 404.

## Rollback (skrót)

`npx vercel rollback` (Hobby: tylko poprzednie wdrożenie) albo ponowna publikacja starego
SHA. Cofa kod, nie migracje/dane/zmienne. Odbiór: zmiana UI bez migracji -> rollback ->
koszyk zachowany -> `npx vercel promote` nowego wdrożenia.

## Pliki Lab 10

`vercel.json`, `package.json` (`engines`, `build`), `lib/db-client.ts`, `lib/db-pool.ts`,
`lib/db.ts`, `lib/auth-options.ts`, `prisma.config.ts`, `prisma/seed.ts`, `app/api/*`,
`.vercelignore`, `.env.example`, `scripts/db-deploy.sh`, `scripts/deploy-prod.sh`, `scripts/verify-remote-db.sql`, `scripts/backup.sh`,
`scripts/bench.ts`, `docs/bench-results.json`, `playwright.config.ts`,
`tests/browser/cart.spec.ts`, `lib/__tests__/deploy-config.test.ts`.
