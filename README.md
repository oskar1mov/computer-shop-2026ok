# Sklep komputerowy - Lab 06-09 (Next.js, PostgreSQL, Prisma, Better Auth)

Projekt zaliczeniowy z przedmiotu **Programowanie back-end**, laboratoria 6-9
(Politechnika Krakowska im. Tadeusza Kościuszki, Wydział Mechaniczny, Katedra
Informatyki Stosowanej M-07).

- Autor: Oskar Karimov
- Kierunek: Informatyka Stosowana
- Rok akademicki: 2026/27
- Grupa: 14K1
- Kontakt: oskar.karimov@student.pk.edu.pl

## Wersje środowiska (rzeczywiście zainstalowane)

| Narzędzie | Wersja | Źródło |
|---|---|---|
| Node.js | v24.22.2 (24 LTS) | `.nvmrc`, `.node-version` |
| npm | 11.19.1 | - |
| Next.js | 16.4.5 | `package.json` / `package-lock.json` |
| React / react-dom | 19.2.8 | `package-lock.json` |
| TypeScript | 5.9.3 | `package-lock.json` |
| ESLint | 9.x (`eslint-config-next@16.4.5`) | `package.json` |

Generator projektu: `npx create-next-app@16.3.8 computer-shop-2026ok --typescript
--eslint --app --no-tailwind --no-src-dir --import-alias "@/*" --no-turbopack`.
Next.js i `eslint-config-next` zostały następnie podbite do **16.4.5** (patrz
"Odstępstwo od instrukcji" niżej) - to jedyne odstępstwo od wersji 16.3.x
podanej w instrukcji.

## Odstępstwo od instrukcji: wersja Next.js

Instrukcja podaje "Next.js 16.3.x" (przykład: `create-next-app@16.3.8`). Po
instalacji `npm audit` zgłosił **krytyczną** podatność w next 16.0.0-16.4.0:
nieuwierzytelnione zdalne wykonanie kodu (RCE) w API optymalizacji obrazów dla
plików SVG (GHSA-2464-fhr4-w9xw), a także DoS w Server Actions i RCE w `use
cache` dla typed arrays. Świadomie podbiłem `next` i `eslint-config-next` do
**16.4.5** (łatka w tej samej gałęzi 16.x, bez zmiany API użytego w tym
projekcie) - to jedyna uzasadniona różnica względem przykładu z PDF. Pozostało
8 podatności **moderate** (ReDoS w `minimatch`, głęboko w zależnościach
`typescript-eslint` używanych wyłącznie przez `eslint` w czasie developmentu,
nie trafiają do produkcyjnego bundla) - naprawienie ich wymagałoby
niekompatybilnego downgrade'u `eslint-config-next`, więc zostały świadomie
pozostawione (ryzyko ograniczone do narzędzia lint na maszynie dewelopera).

## Źródła grafik

Ikony produktów (`public/images/products/{cpu,gpu,ram,disk}.svg`) to własne,
proste grafiki wektorowe SVG autorstwa Oskara Karimova, narysowane ręcznie na
potrzeby tego projektu (brak zewnętrznego źródła/licencji do wskazania). Logo
Politechniki Krakowskiej (`public/pk-logo.svg`) oraz `app/favicon.ico` pochodzą
z materiałów dostarczonych do laboratorium (`Materials/` z archiwum
laboratoryjnego).

**TODO:** zastąpić placeholdery SVG prawdziwymi zdjęciami produktów z
udokumentowanym źródłem/licencją, jeśli prowadzący tego wymaga.

## Jak uruchomić

**Od Lab 08 aplikacja wymaga bazy PostgreSQL** - najpierw kroki z sekcji
"Lab 08 - Uruchomienie bazy i zmienne" (`.env`, `docker compose up -d --wait`,
`prisma generate`, `migrate deploy`, `db seed`), potem poniższe polecenia.
**Od Lab 09** w `.env` muszą być też cztery zmienne uwierzytelniania (sekcja "Lab 09");
bez nich `build` i `start` kończą się jawnym błędem konfiguracji.

```bash
nvm use                 # albo: zainstaluj Node.js 24 LTS zgodnie z .nvmrc
npm ci
npm run lint
npm run test
npm run build
npm run start            # produkcyjnie, http://localhost:3000
# albo w trybie deweloperskim:
npm run dev
```

Dane produktów są już wygenerowane w `data/products.json` (100 pozycji,
deterministycznie, seed w `lib/products/seed.ts`). Żeby wygenerować je od nowa:

```bash
npm run generate-data
```

## Wynik realnych sprawdzeń Lab 06 (stan z Lab 06)

Aktualne wyniki po Lab 07 - patrz sekcja "Lab 07" niżej.

- `npm run lint` - **0 błędów**, 2 ostrzeżenia `@next/next/no-img-element`
  (celowe, patrz niżej).
- `npm run test` - **17/17 testów przechodzi** (`node --test`, moduł
  `lib/products`: walidacja kontraktu i repozytorium/sortowanie).
- `npm run build` - przechodzi, `/` `/about` `/basket` `/order-history`
  `/_not-found` statyczne, `/product-list` i `/api/products` dynamiczne
  (korzystają z `searchParams`/`request.url`).
- `npm run start` + ręczne zapytania: `/` `/product-list` `/basket`
  `/order-history` `/about` → 200; `/nieznany-adres` → 404; `GET
  /api/products?type=cpu` → 200 z listą; `GET /api/products?type=bogus` → 400 z
  komunikatem błędu.
- Kontrolowany eksperyment: tymczasowy `throw` w `lib/products/core.ts` dał
  `GET /product-list` → **500** w `next dev` (błąd przechwycony przez granicę
  `app/product-list/error.tsx`) - po weryfikacji przywrócony oryginalny kod.

### Dlaczego `<img>` zamiast `next/image` w dwóch miejscach

`next/image` domyślnie odmawia optymalizacji plików SVG (flaga
`dangerouslyAllowSVG`) - włączenie tej flagi otworzyłoby dokładnie tę samą
klasę podatności (RCE w API optymalizacji obrazów dla SVG), przez którą
podbiłem wersję Next.js (patrz wyżej). Dla logo PK i lokalnych placeholderów
SVG użyłem więc zwykłego `<img>` z jawnymi `width`/`height`/`alt` - to świadome
odstępstwo od reguły lint `@next/next/no-img-element`, nie przeoczenie.

## Architektura: podział serwer/klient

> Od Lab 08 `lib/products/repository.ts` korzysta z PostgreSQL przez Prisma
> (`lib/products/prisma-repository.ts`, `lib/db.ts`); `core.ts` (JSON) służy już tylko
> testom i porównaniu kolejności. Opis poniżej dotyczy stanu z Lab 06.

- `lib/products/core.ts` - czysta logika repozytorium (filtrowanie,
  sortowanie, odczyt `data/products.json`; od Lab 07 fabryka
  `createJsonProductRepository`), bez zależności od React/Next.
  Testowalna bezpośrednio pod `node --test`.
- `lib/products/repository.ts` - cienki wrapper nad `core.ts` z `import
  "server-only"` na górze - próba zaimportowania go w komponencie klienckim
  (`"use client"`) zakończy się błędem kompilacji. Tego modułu używają
  `app/product-list/(catalog)/page.tsx` i `app/product-list/[id]/page.tsx` (Server Components) i `app/api/products/route.ts`
  (Route Handler) - **ten sam** moduł, bez dodatkowego żądania HTTP strony do
  własnego API.
- `app/product-list/(catalog)/page.tsx` (od Lab 07 w grupie tras) nie ma `"use client"` - jest Server Component,
  wykonuje się wyłącznie na serwerze, do przeglądarki trafia już wyrenderowany
  HTML plus dane potrzebne do ewentualnej hydracji - **nie** cały
  `data/products.json`.
- `app/product-list/(catalog)/error.tsx` **musi** być komponentem klienckim (`"use
  client"` na górze pliku) - to wymóg granic błędów w App Routerze (błąd musi
  być złapany po stronie klienta, żeby można było wywołać `retry()` bez
  przeładowania całej strony).

## Odpowiedzi na pytania "Do wyjaśnienia" z instrukcji Lab 06

**`page.tsx` vs `layout.tsx`.** `page.tsx` to zawartość unikalna dla danej
trasy (liść drzewa routingu) - renderuje się od nowa przy każdej nawigacji do
tej trasy. `layout.tsx` to wspólna powłoka (nagłówek, stopka, nawigacja)
obejmująca `page.tsx` i wszystkie zagnieżdżone trasy; przy nawigacji
pomiędzy trasami w tym samym segmencie `layout.tsx` **nie** jest
re-renderowany, więc zachowuje stan (np. otwarte menu).

**Czy do publicznej strony (katalogu) potrzeba osobnego layoutu?** Nie w tym
zakresie zadania - jeden layout w `app/layout.tsx` wystarcza, bo wszystkie
trasy (`/`, `/product-list`, `/basket`, `/order-history`, `/about`) mają
identyczną nawigację/nagłówek/stopkę. Zagnieżdżony layout przyda się dopiero w
Lab 07 dla szczegółów produktu (np. inny układ dla `/product-list/[id]`).

**Co w nawigacji przez `Link` pozostaje wspólne?** Cały `layout.tsx` (nagłówek,
logo, stopka) nie jest przeładowywany ani ponownie montowany - `next/link`
wykonuje nawigację po stronie klienta (prefetch + wymiana zawartości `<main>`),
bez pełnego przeładowania dokumentu.

**Gdzie wykonuje się funkcja repozytorium i jakie dane trafiają do
przeglądarki?** `productRepository.getProducts()`/`getProductById()` wykonują
się **wyłącznie na serwerze** (import "server-only" to wymusza). Do
przeglądarki trafia already-rendered HTML wygenerowany z wyniku tej funkcji
(oraz - przy hydracji komponentów klienckich - tylko te dane, które faktycznie
trafiają do propsów komponentu klienckiego; tu żaden taki komponent nie
dostaje pełnej listy produktów).

**Dlaczego import całego JSON-a do komponentu klienckiego zmienia
architekturę?** Komponent kliencki (`"use client"`) jest serializowany do
bundla JS wysyłanego do przeglądarki. Import `data/products.json` wewnątrz
takiego komponentu włączyłby **cały** zbiór danych (100 rekordów) do tego
bundla i uruchomił filtrowanie/sortowanie w przeglądarce zamiast na serwerze -
więcej danych w sieci, więcej JS do pobrania i wykonania, oraz utrata
możliwości statycznego/serwerowego renderowania tej treści. Pakiet
`server-only` wymusza błąd kompilacji dokładnie w takiej sytuacji.

**Czy `"use client"` wyklucza początkowe renderowanie HTML na serwerze?** Nie.
Next.js nadal renderuje komponent kliencki do HTML na serwerze przy pierwszym
żądaniu (SSR) - `"use client"` oznacza tylko, że komponent **dodatkowo**
hydratuje się i może używać stanu/efektów/zdarzeń w przeglądarce, nie że
pomija SSR.

**Dlaczego brak funkcjonalności (koszyk, historia) to nie awaria?** Bo to
**oczekiwany**, zaprojektowany stan aplikacji na tym etapie - strona renderuje
się poprawnie (status 200), pokazuje jasny komunikat tekstowy, nie rzuca
wyjątku. Awaria (granica `error.tsx`, status 500) to **nieoczekiwany** wyjątek
w trakcie renderowania, którego aplikacja nie przewidziała.

**Czy `error.tsx` przechwytuje błąd layoutu w tym samym segmencie?** Nie - w
hierarchii komponentów `error.js` jest rodzicem dla `page.js`, ale **dzieckiem**
dla `layout.js` tego samego segmentu (layout.js opakowuje error.js). Błąd
rzucony w samym `layout.tsx` danego segmentu musi zostać złapany przez
`error.tsx` segmentu **nadrzędnego** (albo `global-error.tsx` dla layoutu
głównego) - nie przez `error.tsx` tego samego poziomu.

**Czy "nie znaleziono" zawsze oznacza HTTP 404 w odpowiedzi strumieniowej?**
Nie zawsze. Next.js dokumentuje, że `not-found.js` wywołany przez `notFound()`
zwraca kod **200** dla odpowiedzi strumieniowych (streaming - bo nagłówki są
już wysłane zanim renderowanie dotrze do wywołania `notFound()`) i dopiero
**404** dla odpowiedzi niestrumieniowych. Realny status widziany przez klienta
zależy więc od tego, czy strona była renderowana strumieniowo.

**Dlaczego błąd w trakcie `npm run build` dla Server Component nie jest testem
"błędu obsługiwanego dopiero przy żądaniu"?** `app/product-list/page.tsx` jako
Server Component może zostać wyrenderowany statycznie (prerenderowany) już
**podczas builda** (jeśli nic nie wymusza dynamicznego renderowania w danym
wariancie parametrów) - rzucony w tym momencie wyjątek przerywa sam proces
`next build`, zanim jakikolwiek serwer obsłuży realne żądanie HTTP. To inny
mechanizm niż błąd przechwycony w czasie działania serwera przez
`error.tsx` - stąd kontrolowany eksperyment z wymuszonym `throw` wykonałem na
`npm run dev` (renderowanie na żądanie), a nie w trakcie `npm run build`.

## Ograniczenia tej implementacji

- Stan z Lab 06: koszyk i historia były placeholderami. Od Lab 09 koszyk działa,
  historia zamówień nadal pokazuje brak implementacji.
- Obrazy produktów to własne, uproszczone SVG, nie prawdziwe zdjęcia (patrz
  TODO wyżej).
- Jeden podstawowy sposób sortowania na `/product-list` (nazwa / najnowsze) -
  interaktywne filtry i strona szczegółów produktu to zakres Lab 07.
- Rozszerzenie "Eksperyment z layoutem" (Link vs pełne przeładowanie) nie
  zostało zrealizowane - priorytetem było Read-only API, a w drugiej
  kolejności `loading`/`Suspense`.

## Rozszerzenia (wymagane minimum jedno, zrealizowano dwa)

1. **Read-only API** - `GET /api/products` (`app/api/products/route.ts`) z
   filtrem `type` i sortowaniem `sort`, walidacją parametrów (400 przy błędnej
   wartości), pustą tablicą `[]` (status 200) dla poprawnego zapytania bez
   wyników. Współdzieli moduł repozytorium ze stroną serwerową - bez żądania
   HTTP do samego siebie.
2. **Loading/Suspense** - `app/product-list/loading.tsx` (konwencja plikowa
   Next.js, automatyczna granica `Suspense` segmentu) + opcjonalne, włączane
   parametrem `?slow=1` sztuczne opóźnienie 1.2 s przed odczytem danych w
   `app/product-list/page.tsx`, żeby dało się zobaczyć stan ładowania. W
   `next dev` opóźnienie i stan `loading.tsx` są widoczne przy każdym żądaniu;
   w produkcji (`next build && next start`) `/product-list` jest oznaczona
   jako trasa dynamiczna (`ƒ`), więc zachowanie jest analogiczne - różnica
   względem dev to głównie brak narzutu kompilacji on-demand.

## Lab 07 - trasy dynamiczne, filtry w URL, aktywna nawigacja

Środowisko bez zmian względem Lab 06 (żadna zależność nie została dodana ani
zaktualizowana): Node.js v24.22.2, npm 11.19.1, Next.js 16.4.5, React 19.2.8,
TypeScript 5.9.3, ESLint 9. Cache Components i React Compiler wyłączone.

### Trasy

| Trasa | Plik | Renderowanie (`next build`) |
|---|---|---|
| `/product-list` | `app/product-list/(catalog)/page.tsx` | ƒ dynamiczna (`searchParams`) |
| `/product-list/[id]` | `app/product-list/[id]/page.tsx` | ● id 1-6 prerenderowane, pozostałe przy żądaniu |
| brak produktu | `app/product-list/[id]/not-found.tsx` | `notFound()` |
| awaria szczegółów | `app/product-list/[id]/error.tsx` | granica błędu (komponent kliencki) |

`(catalog)` to grupa tras - nie zmienia adresu. Dzięki niej `loading.tsx` i
`error.tsx` katalogu nie obejmują strony szczegółów (patrz `docs/lab-07.md`, pyt. 3).

### Kontrakt URL katalogu

| Parametr | Wartości | Brak | Pusty / nieznany / powtórzony |
|---|---|---|---|
| `type` | `all`, `cpu`, `gpu`, `ram`, `disk` | `all` | `all` + komunikat |
| `stock` | `all`, `available` (`amount > 0`), `unavailable` (`amount = 0`) | `all` | `all` + komunikat |
| `sort` | `name` (klucz nazwy z Lab 06, UTF-8 bajtowo), `newest` (data malejąco) | `name` | `name` + komunikat |

Remisy w obu sortowaniach: `id` rosnąco. Nieznane nazwy parametrów są ignorowane.
Wielkość liter ma znaczenie (`GPU` to nieznana wartość). Interpretacja:
`lib/products/params.ts` (`parseCatalogParams` -> `toProductCriteria`); repozytorium
dostaje tylko typowane kryteria. Id produktu: `^[1-9][0-9]*$`, `Number.isSafeInteger`,
zakres 1..2147483647 (`parseProductId`), sprawdzane przed odczytem repozytorium.

Przykładowe adresy:

- `/product-list?type=gpu&stock=available&sort=newest` - 19 produktów
- `/product-list?type=disk&stock=unavailable` - 4 produkty (id 42, 62, 22, 82)
- `/product-list?type=gpu&type=cpu&sort=newest` - wszystkie, od najnowszych, komunikat
- `/product-list/4` (dostępny), `/product-list/3` (stan 0), `/product-list/01` (404)

Sterowanie: formularz `GET` (bez JS, każde zatwierdzenie = `push` w historii, więc
Wstecz/Dalej przywracają filtry; `replace` nie jest używany). "Wyczyść filtry" =
link do `/product-list`. Formularz ma `key` z bieżących parametrów, żeby kontrolki
zawsze odpowiadały adresowi.

Nawigacja: `app/components/NavLink.tsx` (`"use client"`, `usePathname`) + czysta
funkcja `lib/nav.ts`. `/` - dopasowanie dokładne; sekcje - adres lub `adres/...`
(granica segmentu, `/product-listing` nie pasuje). `aria-current="page"` dla bieżącej
strony, `"true"` dla podstrony sekcji (szczegóły produktu). Układ i katalog zostają
komponentami serwerowymi.

### Wyniki sprawdzeń Lab 07 (ta maszyna, 2026-11-24)

- `npm ci` - OK (346 pakietów; `npm audit`: 7 moderate w `minimatch` przez
  `typescript-eslint` - tylko narzędzie lint, jak w Lab 06).
- `npm run lint` - 0 błędów, 3 ostrzeżenia `@next/next/no-img-element` (celowe, SVG).
- `npm run test` - **41/41** (`node --test "lib/**/__tests__/*.test.ts"`).
- `npm run build` - OK; ● `/product-list/1..6`, ƒ `/product-list`.
- `npm run start` - scenariusze Tabeli 6.1 sprawdzone przez `curl` (kody HTTP) i
  headless Chrome (`--dump-dom`, wyrenderowany DOM): szczegóły id 4 i 3 (stan 0) -> 200;
  `abc`, `12abc`, `0`, `-1`, `01`, `2147483648`, `9007199254740993`, `2147483647` -> 404
  z widokiem "Nie znaleziono produktu"; filtry łącznie i komunikaty o błędnych
  parametrach - zgodne; `aria-current` poprawne.
- Kontrolowana awaria (tymczasowa, usunięta przed końcowym build): w stronie
  szczegółów i osobno w `generateMetadata` -> HTTP 500, widok `error.tsx` z `digest`,
  treść błędu tylko w logu serwera. Wyjątek w prerenderowanej ścieżce przerywa `next build`.
- **Nie sprawdzone przeze mnie interaktywnie:** Wstecz/Dalej, fokus klawiaturą,
  zakładka Network w DevTools - kroki w `docs/lab-07.md`.

Obserwacja dot. HTTP 404: w Next.js 16.4.5 dla `notFound()` na stronie dynamicznej
serwer zwraca **404**, ale HTML zawiera tylko payload RSC, a widok `not-found.tsx`
renderuje przeglądarka (bez JS widać pustą treść). Strona prerenderowana / zwykła
nieznana ścieżka (`/_not-found`) ma pełny HTML.

### Rozszerzenie Lab 07: prerenderowanie szczegółów

`generateStaticParams` zwraca id 1-6 (rekordy testowe z Lab 06, deterministycznie).
(**Usunięte w Lab 08** - patrz "Polityka renderowania".) `dynamicParams = true`: inne poprawne id renderują się przy pierwszym żądaniu, nieznane
dają 404. Wynik `next build`: `● /product-list/1, 2, 5 [+3 more paths]` i pliki
`.next/server/app/product-list/{1..6}.html`. Zaobserwowane w `next start`: id 1 ->
`x-nextjs-cache: HIT` od razu; id 42 -> pierwsze żądanie `MISS`, kolejne `HIT`,
`Cache-Control: s-maxage=31536000`. Czyli strona po wyrenderowaniu jest buforowana -
przy danych tylko do odczytu z pliku to akceptowalne, ale przy bazie (Lab 08) pokazałaby
nieaktualny stan magazynowy. Dlatego `dynamicParams = true` (nie `false`: każdy z 100
produktów ma działać, nie tylko 1-6), a w Lab 08 `generateStaticParams` zostanie
usunięte i zastąpione odczytem przy żądaniu (`connection()`).

### Ograniczenia (Lab 07)

- Brak kombinacji filtrów z pustym wynikiem w danych z Lab 06 - pusty wynik pokryty
  testem na własnym zestawie (TODO: decyzja prowadzącego).
- `/api/products` z Lab 06 bez zmian (nie obsługuje `stock`; zwraca 400 przy błędzie -
  inny kontrakt niż strona).
- Obrazy to nadal placeholdery SVG (`<img>` zamiast `next/image`, patrz wyżej).

### Źródła (Lab 07)

Dokumentacja Next.js dołączona do pakietu (`node_modules/next/dist/docs/`, wersja 16.4.5):
Dynamic Routes, `page` (params/searchParams), `not-found`, `notFound`, `generateMetadata`,
`generateStaticParams`, `loading` (Status codes), `usePathname`, `useSearchParams`,
Route Groups, `error` (`retry`).

## Lab 08 - PostgreSQL 17 i Prisma 7

Od Lab 08 sklep czyta katalog z PostgreSQL. `data/products.json` jest już tylko źródłem
importu (seed) i testów. Cichego powrotu do pliku JSON nie ma.

### Wersje (Lab 08)

| Składnik | Wersja | Uwagi |
|---|---|---|
| `prisma` (dev) | 7.10.1 | `--save-exact`; `npm view prisma dist-tags.latest` = 8.0.0-rc.35, dlatego jawnie linia 7 |
| `@prisma/client` | 7.10.1 | ta sama wersja co CLI |
| `@prisma/adapter-pg` | 7.10.1 | ta sama wersja |
| `pg` / `@types/pg` | 8.23.1 / 8.23.1 | sterownik dla adaptera |
| `dotenv` | 18.0.10 | ładowanie `.env` w CLI i skryptach |
| `tsx` (dev) | 4.23.15 | seed, skrypty, testy integracyjne |
| Obraz bazy | `postgres:17` = PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1) | digest `postgres@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9` |
| Docker / Compose | 29.2.1 / v5.0.2 | |

npm 11 nie uruchamia domyślnie skryptów instalacyjnych (`prisma` preinstall,
`@prisma/engines` postinstall, `esbuild` postinstall: "not yet covered by allowScripts").
Sprawdziłem, że mimo to `prisma --version`, `migrate`, `generate` i `tsx` działają (silnik
schematu przychodzi w pakiecie `@prisma/engines` dla darwin-arm64). Niczego nie zatwierdzałem
globalnie.

`npm audit` po instalacji: 1 critical (`cross-spawn` <7.1, wstrzyknięcie poleceń tylko na
Windows, przez `eslint` i `@prisma/dev`), 3 high (`effect` <=3.22 przez `@prisma/config`, ReDoS),
7 moderate (`minimatch`, jak w Lab 06). Wszystkie dotyczą narzędzi CLI uruchamianych lokalnie,
nie kodu w bundlu aplikacji. Proponowana "naprawa" `effect` to downgrade do Prisma 6, sprzeczny
z instrukcją, więc zależności zostały bez zmian.

### Uruchomienie bazy i zmienne

```bash
cp .env.example .env            # ustaw własne hasło (POSTGRES_PASSWORD i oba URL)
docker compose up -d --wait     # postgres:17, healthcheck pg_isready
npx --no-install prisma generate
npx --no-install prisma migrate deploy   # albo migrate dev przy pracy nad schematem
npx --no-install prisma db seed
```

| Zmienna (`.env.example`) | Znaczenie |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | inicjalizacja kontenera (tylko przy pierwszym utworzeniu wolumenu) |
| `POSTGRES_PORT` | port na hoście, **5433** (na tej maszynie 5432 zajmuje inny kontener) |
| `DATABASE_URL` | aplikacja i CLI Prisma, `postgresql://shop:<hasło>@localhost:5433/shop?schema=public` |
| `TEST_DATABASE_URL` | testy integracyjne i `reserve-race`, baza `shop_test` |

Nazwy własnych zasobów Dockera: projekt `lab08-ok-shop`, kontener `lab08-ok-postgres`,
wolumen `lab08-ok-pgdata`. Zwykły restart: `docker compose stop postgres` /
`docker compose start postgres`. `docker compose down -v` usuwa dane i nie służy do restartu.
Hasło w URL: znaki specjalne kodować (`@` -> `%40`). Lokalne hasło jest losowym ciągiem hex.

`migrate dev` przygotowuje lokalną bazę: porównuje schemat, tworzy i stosuje nowe migracje,
przy rozbieżności może proponować reset. `migrate deploy` tylko stosuje zapisane migracje.
Używają go testy integracyjne (pusty schemat -> `deploy`) i każde inne środowisko.
`migrate reset` kasuje dane i nie jest sposobem na naprawę konfliktów.

### Model i mapowanie

| Prisma | SQL | Uwagi |
|---|---|---|
| `Category.id` | `SERIAL` PK | kategorie dodaje seed (upsert po `code`) |
| `Category.code` | `TEXT UNIQUE`, `CHECK (code IN ('cpu','gpu','ram','disk'))` | = `Product.type` w widoku |
| `Product.id` | `INTEGER` PK, `CHECK (id > 0)` | id z JSON, bez autoincrement, URL bez zmian |
| `Product.code` | `TEXT UNIQUE`, `CHECK (code ~ '^[A-Z0-9]{10}$')` | indeks tylko z `@unique` |
| `name`, `description`, `image` | `TEXT`, `CHECK (length(btrim(name)) > 0)` | treść i lokalne URL obrazów z Lab 06 |
| `price`, `amount` | `INTEGER`, `CHECK (>= 0)` | grosze / sztuki, górna granica = int32 |
| `date` | `TIMESTAMPTZ(3)` | milisekundy zachowane (`toISOString()` w widoku) |
| `nameSortKey` | `TEXT COLLATE "C"` | `nameSortKey()` z `lib/products/sort-key.ts`, nie wychodzi poza repozytorium |
| `categoryId` | FK `ON DELETE RESTRICT` | nie da się usunąć kategorii z produktami |

Indeksy: `Product(categoryId)`, `Product(nameSortKey, id)`, `Product(date DESC, id)`, pod
zapytania katalogu i sprawdzanie FK. CHECK i `COLLATE` są w
`prisma/migrations/20261201152454_catalog/migration.sql` (blok "Własny SQL"). Collation jest
ustawione przed utworzeniem indeksu na tej kolumnie.

Kolejność: `sort=name` -> `[{ nameSortKey: "asc" }, { id: "asc" }]`, `sort=newest` ->
`[{ date: "desc" }, { id: "asc" }]`. Baza ma domyślnie `en_US.utf8`. Sprawdziłem, że ta
reguła daje inną kolejność dla polskich znaków, dlatego kolumna ma `COLLATE "C"`.

### Polityka renderowania (Lab 08)

`/product-list`, `/product-list/[id]` i `generateMetadata` wywołują `await connection()`
przed odczytem bazy, więc każde żądanie czyta aktualne dane. Nie ma buforowania.
`connection()` nie jest w repozytorium, bo z repozytorium korzystają też skrypty i testy.
`generateStaticParams` i `dynamicParams` z rozszerzenia Lab 07 zostały usunięte. W Lab 07
strona była buforowana na rok (`s-maxage=31536000`). `next build`: `ƒ /product-list`,
`ƒ /product-list/[id]`.

### Wyniki sprawdzeń Lab 08 (ta maszyna, 2026-12-01)

- `npm ci` (493 pakiety) -> `npx --no-install prisma generate` (po usunięciu `lib/generated`) -> OK.
- `npx --no-install prisma migrate status` -> "Database schema is up to date!".
- `npm run lint` -> 0 błędów, 3 ostrzeżenia `<img>` (jak w Lab 07).
- `npm run test` -> 41/41; `npm run test:integration` -> **13/13** na `shop_test`. Testy
  odtwarzają schemat wyłącznie z migracji, sprawdzają dwukrotny seed, wycofanie transakcji,
  zgodność obu adapterów w 30 kombinacjach filtrów, zestaw z polskimi znakami, remisami i
  milisekundami, CHECK/UNIQUE/FK surowym SQL, niedostępną bazę i współbieżną rezerwację.
- `npm run build` -> OK; `npm run start` -> `/`, `/product-list`, filtry, `/product-list/3` ->
  200; `/product-list/01` -> 404.
- Seed ×2: 4 kategorie, 100 produktów, md5 całej tabeli Product identyczne przed i po.
- **Trwałość:** `npm run set-amount -- 42 7` (0 -> 7). Zmiana od razu widoczna w szczegółach
  i w `?type=disk&stock=available` (20 -> 21 wyników). `set-amount -- 42 -1` -> błąd, kod 1.
  Restart aplikacji i `docker compose stop/start postgres` bez seeda -> nadal 7 szt. (lista,
  filtr i szczegóły). Na koniec przywrócono 0.
- **Awaria bazy** (`docker compose stop postgres`): katalog -> widok "Coś poszło nie tak"
  (HTTP 200, bo `loading.tsx` zaczyna streaming), szczegóły -> HTTP 500 "Nie udało się wczytać
  produktu", `abc` -> 404 bez zapytania. Bez treści błędu w HTML. Po `start` działa bez
  restartu aplikacji.
- `.next/static` nie zawiera `DATABASE_URL`, `PrismaPg` ani `postgresql://`. Hasła nie ma w `.next`.

### Rozszerzenie Lab 08: zapis współbieżny

`reserveStock()` (`lib/products/admin.ts`) wykonuje jedną instrukcję
`UPDATE ... SET amount = amount - n WHERE id = ? AND amount >= n` (`updateMany` z warunkiem)
i zwraca `count === 1`. Sprawdzenie i zmniejszenie stanu są atomowe. Druga transakcja czeka
na blokadę wiersza, potem ponownie ocenia warunek i nic nie zmienia. Nie ma osobnego odczytu
ani wyższego poziomu izolacji, więc nie ma konfliktów do ponawiania. `npm run reserve-race`
działa tylko na `shop_test` (sprawdza `current_database()`) z własnym rekordem
id 2000000001. Wynik: 5 rund, w każdej `[true, false]` albo `[false, true]`, stan 0.
Ten sam scenariusz (10 rund) jest w testach integracyjnych.

### Źródła (Lab 08)

Materiały wskazane w instrukcji Lab 08: Prisma ORM v7 (Config API, Zmiany w Prisma 7,
Zarządzanie połączeniami, Seeding, Transakcje, Filtrowanie i sortowanie, Relacje, Akcje
referencyjne, Własny SQL w migracjach), oficjalny obraz `postgres`, gotowość usług w Compose,
PostgreSQL 17 (ograniczenia, EXPLAIN). Implementację oparłem na listingach z instrukcji,
deklaracjach typów zainstalowanych pakietów (`@prisma/adapter-pg`, wygenerowany klient) oraz
dokumentacji Next.js 16.4.5 w `node_modules/next/dist/docs` (`connection`).

## Lab 09 - logowanie GitHub (Better Auth) i własny koszyk

Ściąga i odpowiedzi na pytania: `docs/lab-09.md`.

### Wersje (Lab 09)

| Pakiet | Wersja | Uwagi |
|---|---|---|
| `better-auth` | 1.7.7 | `--save-exact` |
| `@better-auth/prisma-adapter` | 1.7.14 | `--save-exact` |
| `auth` (dev) | 1.7.7 | CLI Better Auth |

Wszystkie wersje z instrukcji istnieją w npm i zostały zainstalowane bez zmian. Uwaga:
adapter 1.7.14 wymaga `@better-auth/core ^1.7.14`, więc w drzewie są dwie kopie rdzenia:
1.7.29 (dla adaptera) i 1.7.7 (dla `better-auth` i CLI). `npm ls` nie zgłasza błędów,
typy i testy przechodzą. Instalacja podbiła też pomocnicze pakiety `@babel/*` w lockfile.
Pozostałe wersje jak w Lab 08.

### Konfiguracja OAuth i zmienne

GitHub -> Settings -> Developer settings -> **OAuth Apps** (nie GitHub App):

- Homepage URL: `http://localhost:3000`
- Authorization callback URL: `http://localhost:3000/api/auth/callback/github`

| Zmienna (`.env`, wzór w `.env.example`) | Znaczenie |
|---|---|
| `BETTER_AUTH_SECRET` | losowy, min. 32 znaki: `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | `http://localhost:3000` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | z OAuth App; tylko serwer |
| `DATABASE_URL` | jak w Lab 08 |

Zakresy: domyślne dostawcy (`read:user`, `user:email`), bez dostępu do repozytoriów.
Ochrona `state`, CSRF i sprawdzanie Origin nie są wyłączane. Brak zmiennej = błąd przy
konfiguracji (`requireEnv`). Inny port wymaga zmiany `BETTER_AUTH_URL` i obu adresów w GitHubie.

### Pliki

| Plik | Rola |
|---|---|
| `lib/auth-options.ts` | wspólne ustawienia (GitHub, `session.cookieCache.enabled: false`) |
| `lib/auth.ts` | instancja aplikacji, `prismaAdapter` (`postgresql`), istniejący klient Prisma |
| `auth.ts` | tylko dla CLI (`dotenv/config`, bez adaptera i `server-only`) |
| `app/api/auth/[...all]/route.ts` | `toNextJsHandler(auth)` |
| `lib/auth-client.ts`, `app/components/AuthButtons.tsx` | `signIn.social`, `signOut`, unieważnianie sesji |
| `lib/session.ts` | `getCurrentSession()` z nagłówków bieżącego żądania |
| `lib/cart/data.ts` (`server-only`) | `getMyCart`, `addProduct`, `setQuantity`, `removeItem` |
| `lib/cart/service.ts`, `store.ts` | sesja -> walidacja -> zapytania z warunkiem właściciela |
| `app/basket/actions.ts` (`"use server"`) | mutacje wywoływane z formularzy |

### Gdzie ustalany jest właściciel

`lib/cart/data.ts`, **linia 11**:
`resolveUserId: async () => (await getCurrentSession())?.user.id ?? null`
(`getCurrentSession` -> `lib/session.ts`, linia 13: `auth.api.getSession({ headers: await headers() })`).
Warunek własności w tym samym zapytaniu: `lib/cart/store.ts`, linie 95 i 124
(`{ id: itemId, cart: { userId: ownerId } }`), odczyt: linia 18.

### Migracje

`prisma/migrations/20261203150806_auth_cart` - tylko dodaje tabele `user`, `session`,
`account`, `verification`, `Cart`, `CartItem`; migracja `catalog` bez zmian. Schemat auth
wygenerowany do pliku pomocniczego i scalony ręcznie:

```bash
npx --no-install auth generate --config auth.ts --adapter prisma --output auth.prisma
# scalenie z prisma/schema.prisma, usunięcie auth.prisma
npx --no-install prisma migrate dev --create-only --name auth_cart
# dopisany CHECK, przegląd SQL
npx --no-install prisma migrate dev && npx --no-install prisma generate
```

Na innym środowisku wystarczy `prisma migrate deploy` + `prisma generate`. Bez `auth migrate`
i bez `migrate reset`. Seed dotyka tylko `Category` i `Product`.

Ograniczenia: `Cart.userId` unikalny, FK do `user` (Cascade); `(cartId, productId)` unikalne;
`CartItem.cartId` Cascade, `CartItem.productId` Restrict; `CHECK (quantity BETWEEN 1 AND 99)`.

### Kontrakt operacji

| Operacja | Wejście z przeglądarki | Wynik |
|---|---|---|
| `getMyCart()` | brak | `CartView` albo `null` (brak sesji); brak koszyka = pusto, suma 0 |
| `addProduct(productId)` | `productId` | +1 sztuka, koszyk powstaje przy pierwszym zapisie |
| `setQuantity(itemId, quantity)` | `itemId`, `quantity` | tylko własna pozycja |
| `removeItem(itemId)` | `itemId` | tylko własna pozycja |

Mutacje zwracają `{ ok: true, message }` albo `{ ok: false, errors: { productId?, itemId?,
quantity?, form? } }`. Formularz ma zamknięty zestaw pól: dodatkowe (np. `userId`, `price`)
powodują odmowę. ID: zapis `^[1-9][0-9]*$`, `Number.isSafeInteger`, zakres int32
(`CartItem.id` to `Int`). Cudza i nieistniejąca pozycja dają ten sam komunikat. Bez sesji:
„Zaloguj się, aby korzystać z koszyka.”. Błędy bazy trafiają tylko do logu serwera. Po udanym
zapisie `revalidatePath('/basket')`; sygnały Next.js przepuszcza `unstable_rethrow`.

### Polityka ilości i cen

- Ilość całkowita 1..99 i nie większa niż aktualny `Product.amount`; 0 to błąd (usuwanie osobno).
- Produktu o stanie 0 nie można dodać. Po spadku stanu koszyk pokazuje ostrzeżenie; można
  ustawić ilość mieszczącą się w stanie albo usunąć pozycję (ilość nie jest zmieniana po cichu).
- Koszyk nie rezerwuje towaru i nie zmienia `Product.amount`.
- Ceny i sumy liczy serwer z aktualnych rekordów, w groszach, z kontrolą `Number.isSafeInteger`.
- Współbieżność: transakcja, `INSERT ... ON CONFLICT DO NOTHING` dla koszyka i pozycji,
  blokada wiersza koszyka, warunkowe `UPDATE ... WHERE quantity < limit`.

### Rozszerzenie: sesje na wielu urządzeniach

| Akcja (na `/basket` i w nagłówku) | Metoda | Skutek |
|---|---|---|
| Wyloguj | `signOut` | usuwa tylko bieżącą sesję; drugi profil działa dalej |
| Wyloguj inne urządzenia | `revokeOtherSessions` | zostaje tylko bieżąca |
| Wyloguj wszystkie urządzenia | `revokeSessions` + `signOut` | usuwa wszystkie sesje użytkownika; koszyk zostaje |

`cookieCache` jest wyłączony, więc każde żądanie sprawdza tabelę `session` i unieważnienie
działa od następnego żądania. Test porównawczy pokazuje, że z `cookieCache` (5 min) usunięta
w bazie sesja nadal przechodzi `getSession`, dopóki ważne jest cookie z danymi.

### Testy i demo

```bash
npm test                    # jednostkowe (bez bazy)
npm run test:integration    # na shop_test (schemat odtwarzany z migracji)
npm run build && npm run test:e2e   # next start na porcie 3109 + shop_test, żądania POST
npm run demo:cart           # A/B z SELECT-ami, na shop_test
npm run demo:cart -- --pokaz        # tylko SELECT koszyków z bazy aplikacji
```

Testy tworzą fikcyjnych użytkowników i sesje przez wewnętrzny adapter biblioteki oraz
podpisują cookie losowym sekretem testowym (`tests/support/auth-test.ts`). Aplikacja tego
pliku nie importuje; sesję sprawdza to samo `auth.api.getSession`. `--conditions=react-server`
pozwala załadować moduły `server-only` poza Next.js.

### Wyniki sprawdzeń Lab 09 (ta maszyna, 2026-12-03)

Czysta kopia plików projektu (bez `node_modules`, `.next`, `lib/generated`); zmienne
uwierzytelniania były atrapami podanymi w procesie, baza z lokalnego `.env`.

- `npm ci` (580 pakietów) -> `prisma generate` -> `migrate status`: "up to date".
- `npm run lint` - 0 błędów, 4 ostrzeżenia `<img>`; `tsc --noEmit` - bez błędów.
- `npm test` - **45/45**; `npm run test:integration` - **30/30**.
- `npm run build` - OK; `npm run test:e2e` - **3/3** (plik testu poprawiony w trakcie:
  formularz trzeba wysyłać na stronę, z której pochodzi).
- `npm run start`: `/`, `/product-list`, filtry (19 wyników dla gpu+available), `/product-list/3`
  i `/4`, `/basket`, `/order-history`, `/about` -> 200; `/product-list/01` -> 404.
- Niedostępna baza (zły port w `DATABASE_URL`): `/about` -> 200 z „Konto chwilowo niedostępne”,
  `/basket` z cookie -> 500 (granica błędu), bez treści błędu bazy w HTML.
- `.next/static`: brak adresu bazy i wartości sekretów (jest tylko nazwa zmiennej w kodzie
  biblioteki klienta).

**Wyniki A/B** (testy integracyjne, e2e i demo): `setQuantity`/`removeItem` użytkownika A na
pozycji B -> „Nie ma takiej pozycji w Twoim koszyku.” (jak dla ID nieistniejącego), wiersze B
bez zmian. Brak cookie, zmyślony token, zły podpis, sesja usunięta lub wygasła, obcy Origin ->
bez zmian w bazie.

**Nie sprawdzone przeze mnie:** pełne logowanie przez GitHub z prawdziwymi kluczami (tylko
adres przekierowania, `state`, callback i zakresy), działanie przycisków z JavaScriptem w
przeglądarce, wygląd, dwa profile, restart kontenera bazy (CLI Dockera na tej maszynie
zawieszał się; baza działała).

### Ograniczenia (Lab 09)

- Brak checkoutu, zamówień i rezerwacji stanu; `/order-history` pokazuje brak implementacji.
- Nagłówek odczytuje sesję, więc wszystkie strony renderują się przy żądaniu (także `/`, `/about`).
- Po unieważnieniu sesji z innego urządzenia otwarta karta pokazuje stary widok do następnego
  żądania; mutacja z niej jest odrzucana.
- Tylko logowanie GitHub; użytkownik jest rozpoznawany po koncie dostawcy.
- `npm audit`: 11 zgłoszeń (1 critical, 3 high, 7 moderate), te same liczby co po Lab 08.
- Dwie wersje `@better-auth/core` (patrz "Wersje").

### Źródła (Lab 09)

Instrukcja Lab 09; dokumentacja Better Auth (instalacja, adapter Prisma, Next.js, GitHub,
sesje, bezpieczeństwo) jako wskazana w instrukcji oraz kod i typy zainstalowanych pakietów;
dokumentacja Next.js w `node_modules/next/dist/docs` (data security, server actions,
`revalidatePath`).

## Struktura repozytorium (po `git-commands.sh`)

- `main` - początkowy szkielet z `create-next-app` (TypeScript, ESLint, App
  Router), z podbitą wersją Next.js (16.4.5) i podstawowymi materiałami
  (favicon, logo PK).
- `lab06` - cała właściwa praca laboratoryjna (routing, kontrakt danych,
  repozytorium, strona katalogu, obsługa błędów, testy, rozszerzenia) -
  kilka logicznych commitów.
- `main` po scaleniu (`git merge --no-ff lab06`) + tag `lab06-pr` - stan
  lokalnie symulujący zaakceptowany PR `lab06` → `main` (repozytorium kursu
  jeszcze nie istnieje - patrz `git-commands.sh`).

- `lab07` (z `main` po Lab 06) - praca Lab 07, scalona do `main` (`git-commands-lab07.sh`,
  tag `lab07-pr`).

- `lab08` (z `main` po Lab 07) - praca Lab 08 (`git-commands-lab08.sh`); scalenie do
  `main` po akceptacji PR.

- `lab09` (z `main` po Lab 08) - praca Lab 09 (`git-commands-lab09.sh`); PR do `main`.

Zobacz też `docs/lab-09.md`, `docs/lab-6.md`, `docs/lab-07.md` i `docs/lab-08.md` - ściągi do pokazania na zaliczeniu.
