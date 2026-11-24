# Sklep komputerowy - Lab 06 (Next.js)

Projekt zaliczeniowy z przedmiotu **Programowanie back-end**, laboratorium 6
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

## Wynik realnych sprawdzeń (ten projekt, ta maszyna)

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
  sortowanie, odczyt `data/products.json`), bez zależności od React/Next.
  Testowalna bezpośrednio pod `node --test`.
- `lib/products/repository.ts` - cienki wrapper nad `core.ts` z `import
  "server-only"` na górze - próba zaimportowania go w komponencie klienckim
  (`"use client"`) zakończy się błędem kompilacji. Tego modułu używają
  `app/product-list/page.tsx` (Server Component) i `app/api/products/route.ts`
  (Route Handler) - **ten sam** moduł, bez dodatkowego żądania HTTP strony do
  własnego API.
- `app/product-list/page.tsx` nie ma `"use client"` - jest Server Component,
  wykonuje się wyłącznie na serwerze, do przeglądarki trafia już wyrenderowany
  HTML plus dane potrzebne do ewentualnej hydracji - **nie** cały
  `data/products.json`.
- `app/product-list/error.tsx` **musi** być komponentem klienckim (`"use
  client"` na górze pliku) - to wymóg granic błędów w App Routerze (błąd musi
  być złapany po stronie klienta, żeby można było wywołać `retry()` bez
  przeładowania całej strony).

## Odpowiedzi na pytania "Do wyjaśnienia" z instrukcji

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

Zobacz też `docs/lab-6.md` - krótsza wersja do pokazania na zaliczeniu.
