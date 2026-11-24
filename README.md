# Sklep komputerowy - Lab 06-07 (Next.js)

Projekt zaliczeniowy z przedmiotu **Programowanie back-end**, laboratoria 6 i 7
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

- Koszyk i historia zamówień to czytelne placeholdery - zaplanowane do
  implementacji w kolejnych laboratoriach.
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
`dynamicParams = true`: inne poprawne id renderują się przy pierwszym żądaniu, nieznane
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

Zobacz też `docs/lab-6.md` i `docs/lab-07.md` - ściągi do pokazania na zaliczeniu.
