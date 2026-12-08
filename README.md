# Sklep komputerowy - Lab 06-10 (Next.js, PostgreSQL, Prisma, Better Auth, Vercel)

Projekt zaliczeniowy z przedmiotu **Programowanie back-end**, laboratoria 6-10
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

## Lab 10 - wdrożenie (Vercel) i utrzymanie

Ściąga: `docs/lab-10.md` (odpowiedzi "Do wyjaśnienia", tabela odbioru 7.1, diagnoza).

### Wdrożona wersja (uzupełnić po odbiorze)

| | |
|---|---|
| Stabilny adres Production | `https://<DOMENA>.vercel.app` |
| SHA odebranego commitu (`git rev-parse HEAD` na `main`) | `<SHA>` |
| Data publikacji i odbioru | `<RRRR-MM-DD GG:MM>` |
| Gałąź produkcyjna | `main` (praca na `lab10`, scalenie `--no-ff`, `lab10` zostaje) |
| Region aplikacji (funkcje Vercel) | `fra1` - Frankfurt (`vercel.json` -> `regions`) |
| Region bazy | Neon `aws-eu-central-1` - Frankfurt (`<uzupełnić, jeśli inny>`) |
| Wersja serwera bazy | PostgreSQL 17 (`<wersja z verify-remote-db.sql>`) |

**Uzgodnione odstępstwa:** prowadzący zgodził się, że repozytorium GitHub nie jest wymagane.
Nie ma więc integracji Vercel-GitHub, GitHub Actions ani PR. Publikacja idzie przez Vercel CLI
z lokalnego katalogu (`npx vercel --prod`), a SHA pochodzi z lokalnego gita. Zamiast PR
`lab10 -> main` jest lokalne scalenie `--no-ff` (`git-commands-lab10.sh merge`). Link do PR:
brak (nie dotyczy).

### Wersje (Lab 10)

| Składnik | Wersja |
|---|---|
| Node.js | 24.x (`engines.node`, lokalnie v24.22.2; Vercel: Project Settings -> Node.js 24.x) |
| npm | 11.19.1 (lokalnie) |
| Next.js | 16.4.5, Node.js Runtime (bez Edge) |
| Prisma / @prisma/client / @prisma/adapter-pg | 7.10.1 |
| pg | 8.23.1 |
| Better Auth / @better-auth/prisma-adapter | 1.7.7 / 1.7.14 |
| @vercel/functions | 3.12.2 (`attachDatabasePool`) |
| @playwright/test | 1.65.2 (dev, rozszerzenie) |
| Vercel CLI | uruchamiane przez `npx vercel` (sprawdzone: 68.9.0) |
| PostgreSQL lokalnie | 17.12 (Docker, `lab08-ok-postgres`, 127.0.0.1:5433) |

### Konfiguracja (bez sekretów)

Zmienne opisane w `.env.example`. W Vercel (tylko środowisko **Production**):

| Zmienna | Wartość w Production |
|---|---|
| `DATABASE_URL` | adres **pooled** Neon (host z `-pooler`), `sslmode=verify-full` |
| `BETTER_AUTH_URL` | `https://<DOMENA>.vercel.app` - sam origin, bez `/` |
| `BETTER_AUTH_SECRET` | nowy, losowy (`openssl rand -base64 32`), inny niż lokalny |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | osobna produkcyjna OAuth App GitHub |
| `DB_POOL_MAX` | opcjonalnie; domyślnie 3 |

Żadna zmienna nie ma prefiksu `NEXT_PUBLIC_`. Nie ustawiamy `BETTER_AUTH_TRUSTED_ORIGINS`.
Zmiana zmiennej w Vercel działa dopiero w **nowym** wdrożeniu (potem ponowny odbiór).
`MIGRATE_DATABASE_URL` (adres bezpośredni) nie jest zapisywany nigdzie - podaje się go tylko
skryptowi operatora.

Co zmieniono w kodzie i konfiguracji:

- `package.json`: `engines.node = "24.x"`; `build = prisma generate && next build` - jawne
  generowanie klienta w buildzie, **bez** `postinstall` (npm 11 domyślnie blokuje skrypty
  instalacyjne pakietów, a Vercel może używać cache - jawny krok jest pewniejszy). Skrypty
  `lint`, `test`, `start` bez zmian.
- `vercel.json`: `framework: nextjs`, `installCommand: npm ci`, `buildCommand: npm run build`,
  `regions: ["fra1"]`. Migracji i seeda **nie ma** w buildzie.
- `.vercelignore`: Vercel CLI wysyła pliki z dysku, nie z gita - plik wyklucza `.env*`
  (poza `.env.example`), `backups/`, `.vercel/`, artefakty (`node_modules`, `.next`,
  `lib/generated`) i pliki pomocnicze. `scripts/deploy-prod.sh` odmawia publikacji przy
  niezapisanych zmianach, więc wdrożenie = dokładnie commit `main`.
- `lib/db-client.ts` + `lib/db-pool.ts`: własna `pg.Pool` przekazana do `PrismaPg`
  (`max = DB_POOL_MAX`, domyślnie 3; `idleTimeoutMillis` 5 s; `connectionTimeoutMillis`
  10 s), `attachDatabasePool(pool)` z `@vercel/functions`, obsługa `error` puli bez
  wypisywania adresu. `disposeExternalPool: true` - `$disconnect()` zamyka pulę.
- `lib/db.ts`: jeden klient na proces także w produkcji (`globalThis`) - poprawka wykryta
  pomiarem (dwie pule na proces, patrz `docs/lab-10.md`, diagnoza 2).
- TLS: `sslmode=verify-full` w adresie; weryfikacja certyfikatu nie jest wyłączana
  (brak `rejectUnauthorized: false`). `pg` 8.23 i tak traktuje `require` jak `verify-full`
  (z ostrzeżeniem), więc jawne `verify-full` usuwa ostrzeżenie i niejasność.
- `app/api/*/route.ts`: jawne `export const runtime = "nodejs"` (domyślne; Edge jest w
  Next 16 przestarzałe i nie obsługuje sterownika `pg`).
- `app/api/products`: błąd bazy -> 503 `{"error":"Katalog jest chwilowo niedostępny."}`,
  w logu tylko operacja i kod (`[api/products] ... (code=P1001)`), bez adresu i SQL.
- `prisma.config.ts`: `MIGRATE_DATABASE_URL` (bezpośredni) ma pierwszeństwo przed
  `DATABASE_URL` tylko w procesie CLI; gdy jest ustawiony, `migrate dev`, `migrate reset`,
  `db push/pull/execute` są blokowane. Testy integracyjne usuwają tę zmienną w podprocesie.
- Better Auth (`lib/auth-options.ts`): `BETTER_AUTH_URL` musi być samym originem i HTTPS
  (poza localhost); `trustedOrigins: [BETTER_AUTH_URL]` - jeden, konkretny adres, bez
  `*.vercel.app`. Cookie sesji: `HttpOnly`, `SameSite=Lax`, przy HTTPS `Secure` i prefiks
  `__Secure-` (Better Auth wybiera to z `baseURL`). Callback OAuth:
  `https://<DOMENA>/api/auth/callback/github`. Ochrona CSRF/Origin domyślna (włączona).

### Pula połączeń i limity

- Współdzielony `PrismaClient` działa w obrębie **jednego procesu**; Vercel uruchamia wiele
  instancji, więc łączna liczba połączeń ~ `instancje x DB_POOL_MAX`.
- Runtime łączy się przez **pooler Neon** (PgBouncer, tryb transakcyjny, do 10 000 połączeń
  klientów), więc mała pula na instancję wystarcza. Migracje idą adresem **bezpośrednim**
  (PgBouncer w trybie transakcyjnym nie nadaje się do blokad doradczych `migrate deploy`).
- Fluid Compute: jedna instancja obsługuje wiele żądań; `attachDatabasePool` przedłuża
  życie funkcji (`waitUntil`) do zamknięcia bezczynnych połączeń przed zamrożeniem
  instancji, żeby nie zostawiać "wiszących" połączeń. Poza Vercel nic nie robi.
  Ocena: stosujemy - koszt to jedna zależność i kilka linii, zysk to brak wycieku połączeń.

### Procedura: testy -> migracje -> publikacja -> odbiór

Automatyczne: lint, testy, build (lokalnie). Kontrolowane czynności operatora: migracje +
seed (`scripts/db-deploy.sh`), publikacja (`npx vercel --prod`), odbiór, rollback.

```bash
# 0. czysty stan na main po scaleniu lab10
git status                          # brak zmian
git rev-parse HEAD                  # zapisz SHA

# 1. testy (lokalnie, Docker z lab08-ok-postgres)
npm ci && npx --no-install prisma generate
npm run lint && npm test && npm run test:integration
npm run build && npm run test:e2e && npm run test:browser

# 2. migracje + seed zdalnej bazy (operator; pyta o adres DIRECT i o potwierdzenie "tak")
bash scripts/db-deploy.sh
#    potem scripts/verify-remote-db.sql w Neon -> SQL Editor (wszystkie ok = true)

# 3. publikacja tego samego commitu (sprawdza czyste drzewo i main, SHA w metadanych)
bash scripts/deploy-prod.sh        # = npx vercel deploy --prod --meta commitSha=<SHA>

# 4. odbiór wg docs/lab-10.md (tabela 7.1), wpisanie adresu i SHA wyżej
```

Gdy migracja się nie powiedzie: **zatrzymaj publikację**, `npx --no-install prisma migrate
status` + log błędu, napraw migrację nowym commitem (albo `prisma migrate resolve` po
ręcznej naprawie). Reset wspólnej bazy nie jest procedurą naprawy.

### Odtworzenie bazy od zera

1. Neon -> nowy projekt / gałąź (PostgreSQL 17, Frankfurt), pusta baza.
2. `bash scripts/db-deploy.sh` z adresem bezpośrednim: `migrate deploy` odtwarza schemat
   z historii migracji (`20261201152454_catalog`, `20261203150806_auth_cart`) razem z 8
   CHECK-ami, `COLLATE "C"` na `Product.nameSortKey`, kluczami obcymi i unikalnością
   koszyka; `db seed` ładuje 4 kategorie i 100 produktów (upsert - nie usuwa kont, sesji
   ani koszyków; uwaga: przywraca `amount` z pliku).
3. `scripts/verify-remote-db.sql` - kontrola.
4. Ewentualnie dane z kopii: patrz "Rozszerzenie: backup i restore".

### Prawa roli runtime (zalecane rozdzielenie ról)

Migracje wykonuje właściciel (`neondb_owner`, DDL). Aplikacja może używać roli tylko z DML.
Rolę tworzymy w Neon SQL Editor (rola utworzona przez SQL nie dostaje `neon_superuser`,
w przeciwieństwie do roli z panelu). Hasło generujemy lokalnie (`openssl rand -hex 24`) i
wpisujemy tylko w edytorze, nie w repo:

```sql
CREATE ROLE shop_runtime LOGIN PASSWORD '<WYGENEROWANE_HASLO>';
GRANT CONNECT ON DATABASE neondb TO shop_runtime;
GRANT USAGE ON SCHEMA public TO shop_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO shop_runtime;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO shop_runtime;
REVOKE ALL ON "_prisma_migrations" FROM shop_runtime;
-- tabele i sekwencje z PRZYSZŁYCH migracji (tworzone przez neondb_owner):
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO shop_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO shop_runtime;
```

`DATABASE_URL` w Vercel = adres pooled z `shop_runtime`. Sprawdzenie: ostatnie zapytanie
w `scripts/verify-remote-db.sql`. Wariant minimalny (jeśli rola nie zostanie utworzona):
aplikacja używa `neondb_owner` - to świadome ograniczenie demonstracji.

### Plan rollbacku

- Mechanizm: `npx vercel rollback` (albo panel -> Deployments -> "Instant Rollback") -
  natychmiast przełącza domenę na poprzednie wdrożenie Production, bez budowania. Na
  Hobby tylko do **bezpośrednio poprzedniego** wdrożenia. Alternatywa: `git switch
  --detach <stary SHA>` + `npx vercel --prod` (nowe wdrożenie starego kodu).
- Po rollbacku Vercel wyłącza automatyczne przypisywanie domeny nowym wdrożeniom; powrót:
  `npx vercel promote <url-wdrożenia>` albo nowe `npx vercel --prod`.
- Rollback cofa **tylko kod**. Nie cofa migracji, danych (koszyki, sesje) ani zmiennych
  środowiskowych. Przed rollbackiem: czy stary kod działa z aktualnym schematem? Migracje
  addytywne (nowa kolumna z domyślną wartością, nowa tabela) - zwykle tak; destrukcyjne
  (usunięcie/zmiana kolumny) - nie: najpierw sprawdzona kopia (`scripts/backup.sh remote`)
  i plan odzyskania, wdrożenie w dwóch krokach (expand -> contract).
- Odbiór rollbacku: drobna zmiana UI bez migracji -> publikacja -> rollback -> koszyk
  zalogowanego użytkownika nadal ten sam (dane w bazie, nie w wdrożeniu).

### Logi, limity i diagnostyka połączeń

- Logi budowania: Vercel -> Project -> Deployments -> wdrożenie -> **Build Logs**
  (albo `npx vercel inspect <url> --logs`).
- Logi funkcji: Project -> **Logs** (filtr: Production, poziom Error, ścieżka), albo
  `npx vercel logs <url>`. Aplikacja loguje operację i kod błędu, nie adres, hasło,
  cookie, tokeny OAuth ani treść SQL.
- Limity aplikacji: Vercel -> Usage (Hobby: wywołania funkcji, czas CPU, transfer;
  limit czasu funkcji). Limity bazy: Neon -> Project -> Monitoring / Usage (compute
  hours, storage, liczba połączeń), plan Free: autosuspend po ~5 min bezczynności.
- Rozpoznanie problemu z liczbą połączeń: w logach `code=53300` ("too many connections
  for role" / "remaining connection slots are reserved"), "timeout exceeded when trying
  to connect" (pula `pg` pełna dłużej niż `connectionTimeoutMillis`), `ETIMEDOUT`,
  `P1001`; w bazie:
  `SELECT usename, application_name, state, count(*) FROM pg_stat_activity GROUP BY 1,2,3;`
  Neon -> Monitoring -> "Connections". Naprawa: adres pooled, mniejszy `DB_POOL_MAX`,
  jedna pula na proces (`lib/db.ts`).
- Uśpiona baza: pierwsze żądanie po przerwie trwa dłużej (wybudzanie compute), dlatego
  `connectionTimeoutMillis` 10 s.

### Wyniki sprawdzeń Lab 10 (ta maszyna, 2026-12-08)

| Polecenie | Wynik |
|---|---|
| Czysty checkout (kopia plików śledzonych, bez `node_modules`, `.next`, `lib/generated`) + `npm ci` | 600 pakietów, OK |
| `npx --no-install prisma generate` | OK (Prisma Client 7.10.1) |
| `npm run lint` | 0 błędów, 4 ostrzeżenia `no-img-element` (znane, opisane wyżej) |
| `npm test` | 49/49 (w tym nowe: adres Better Auth, trustedOrigins, pula) |
| `npm run build` | OK; wszystkie trasy dynamiczne (ƒ) |
| `npm start` (czysta kopia, wartości przykładowe z `.env.example`) | `/about` 200, nieznany URL 404, `/api/products` 503 bez szczegółów połączenia |
| `npm run test:integration` (shop_test) | 30/30 |
| `npm run test:e2e` (next start + shop_test) | 3/3 |
| `npm run test:browser` (Playwright, Chromium headless) | 2/2 (trzy przebiegi) |
| `bash scripts/db-deploy.sh` na lokalnej shop_test | odmowa przy "nie"; przy "tak": deploy, status, seed OK |
| Bezpiecznik `prisma.config.ts` (`migrate dev`, `db push` z `MIGRATE_DATABASE_URL`) | odmowa |
| `scripts/verify-remote-db.sql` na shop_test | wszystkie `ok = t` |
| `bash scripts/backup.sh local` | kopia zgodna (13 metryk), CHECK działa w kopii |
| `npm run bench` | patrz rozszerzenie niżej |
| Wdrożenie Vercel, migracje na Neon, odbiór | **do wykonania przez autora** - tabela w `docs/lab-10.md` |

Bez prawdziwego `DATABASE_URL` build kończy się błędem `PrismaConfigEnvError` (zmienne
muszą istnieć także przy budowaniu; w Vercel są). Do czystego builda wystarczą wartości
przykładowe - build nie łączy się z bazą.

### Rozszerzenia Lab 10 (wykonane: 3 z 5)

**1. Backup i restore** - `scripts/backup.sh local|remote` (`npm run backup -- local`).
`pg_dump -Fc` (narzędzia z obrazu `postgres:17`, wersja = serwer) do `backups/` (w
`.gitignore`, `chmod 600` - kopia ma e-maile i tokeny sesji), odtworzenie do **odrębnej**
lokalnej bazy `lab08-ok-restore` (usuwanej i tworzonej od nowa, nigdy Production), kontrola
źródło vs kopia: migracje, liczba kategorii/produktów, suma MD5 katalogu, użytkownicy,
sesje, koszyki, suma MD5 pozycji koszyków, CHECK-i, klucze obce, `COLLATE "C"`, brak
sierot, działający CHECK. Tryb `remote` czyta Neon (ukryte wejście adresu,
`sslmode=verify-full`, CA z systemu macOS montowane do jednorazowego kontenera
`lab08-ok-backup`). Wynik `local` (2026-12-08): 13/13 metryk zgodnych. Koszt utrzymania:
kopia ręczna (brak harmonogramu); Neon Free ma też własne odtwarzanie do punktu w czasie
(krótka historia) - nasz dump jest niezależny od dostawcy.

**2. Pomiar wydajności** - `npm run bench` (`scripts/bench.ts`), tylko lokalna `shop_test`,
wyniki w `docs/bench-results.json`. Warunki: Apple M1 (8 rdzeni), Node 24.22.2, PostgreSQL
17.12 w Dockerze (max_connections 100), 100 produktów, klient i serwer na tej samej maszynie
(brak opóźnienia sieci - w chmurze dochodzi RTT do bazy).

A. Warstwa danych (repozytorium Prisma, 3 rundy x 200 zapytań, współbieżność 20):

| pool max | 1. zapytanie | runda 1 p50 / p95 | runda 3 p50 / p95 | zapytań/s (r3) | max otwartych / czekających |
|---|---|---|---|---|---|
| 1 | 14.4 ms | 24.7 / 32.9 ms | 20.0 / 26.7 ms | 965 | 1 / 19 |
| 3 | 8.4 ms | 9.8 / 17.1 ms | 9.5 / 17.0 ms | 1880 | 3 / 17 |
| 10 | 9.1 ms | 6.4 / 17.5 ms | 7.1 / 11.2 ms | 2579 | 10 / 10 |

B. HTTP (`next start`, `DB_POOL_MAX=3`, 3 rundy x 200 żądań, współbieżność 10; katalog,
filtr+sort, szczegóły, `/api/products`): start serwera ~0.7 s, **pierwsze** żądanie
`/product-list` ~114 ms (ładowanie modułów, nowa pula, 1. połączenie); kolejne rundy:
p50 56 -> 52 -> 51 ms, p95 88 -> 69 -> 67 ms, 188 -> 230 req/s; błędy 0; połączenia z bazą
(pg_stat_activity) max **3**, po 6 s bezczynności 0. Przed poprawką `lib/db.ts` ten sam test
pokazywał max **6** połączeń (dwie pule na proces) - diagnoza 2 w `docs/lab-10.md`.
Wniosek: przy `max=3` żądania czekają w kolejce puli (waiting 17), ale p95 pozostaje
niski; zwiększanie puli daje mało, a mnoży połączenia przez liczbę instancji. Koszt
utrzymania: ręczne uruchomienie, wyniki zależą od maszyny.

**3. Test przeglądarkowy koszyka** - `npm run test:browser` (Playwright 1.65.2, Chromium
headless instalowany do `node_modules`: `PLAYWRIGHT_BROWSERS_PATH=0 npx --no-install
playwright install chromium-headless-shell`). Lokalnie, `next start` na porcie 3111 i baza
`shop_test`. Sprawdza: bez sesji `/basket` prosi o logowanie, dodanie jest odrzucone, w
bazie 0 pozycji; z sesją: pusty koszyk -> dodanie -> zmiana ilości na 3 -> odrzucenie 0
(stan w bazie bez zmian) -> usunięcie. Sesja testowa jest zakładana w bazie testowej i
podpisana losowym sekretem przekazanym tylko temu serwerowi - aplikacja nie ma żadnego
publicznego obejścia OAuth. Wynik: 2/2 w trzech kolejnych przebiegach (po poprawce
czekania na hydratację). Koszt: ~100 MB przeglądarki w `node_modules`, ~6 s.

Nie wykonano: automatyczne CI/CD i odrębne środowisko testowe (brak repozytorium GitHub -
uzgodnione z prowadzącym).

### Ograniczenia (Lab 10)

- Darmowa baza Neon usypia compute po bezczynności - pierwsze żądanie wolniejsze
  (wybudzanie); limity godzin compute i miejsca planu Free.
- Vercel Hobby: tylko użytek niekomercyjny, limity funkcji, rollback tylko o jedno
  wdrożenie wstecz.
- Preview wyłączone/nieużywane: brak osobnej bazy i OAuth dla podglądów, więc podgląd
  nie dostaje zmiennych Production (logowanie tam nie działa - świadomie).
- Brak repozytorium GitHub, PR i CI (uzgodnione) - testy uruchamia operator przed publikacją.
- Brak zamówień i płatności; `/order-history` to placeholder.
- Seed przywraca stany magazynowe z pliku (brak zamówień, więc bez skutków ubocznych).
- Jedna OAuth App na Production: callback tylko dla stabilnej domeny.

### Źródła (Lab 10)

Instrukcja `ProgBackEnd_Lab10.pdf`; dokumentacja Vercel (Git/CLI deployments, plany,
zmienne środowiskowe, regiony funkcji, Fluid Compute, `@vercel/functions`
`attachDatabasePool`, logi, Instant Rollback); Prisma 7 (migracje produkcyjne,
`prisma.config.ts`, adapter `@prisma/adapter-pg`, wdrożenie na Vercel); Neon (pooled vs
direct, regiony, role); Better Auth (opcje, `trustedOrigins`, GitHub, Next.js); kod
zainstalowanych pakietów (`better-auth/dist/context/helpers.mjs`, `cookies/index.mjs`,
`@vercel/functions/db-connections`, `pg-connection-string`); dokumentacja Next.js w
`node_modules/next/dist/docs` (`runtime`, Edge Runtime).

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

- `lab10` (z `main` po Lab 09) - praca Lab 10 (`git-commands-lab10.sh`); scalenie do `main`
  (`--no-ff`, `git-commands-lab10.sh merge`), `lab10` zostaje. Wdrażany jest commit `main`.

Zobacz też `docs/lab-10.md`, `docs/lab-09.md`, `docs/lab-6.md`, `docs/lab-07.md` i `docs/lab-08.md` - ściągi do pokazania na zaliczeniu.
