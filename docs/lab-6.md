# Lab 06 - ściąga do pokazania

## 1. Co dodano i w jakich plikach

- `app/layout.tsx`, `app/globals.css` - wspólna nawigacja (`Link`), nagłówek,
  stopka, `lang="pl"`, style dostępnościowe (`:focus-visible`).
- `app/page.tsx`, `app/about/page.tsx` - informacja o projekcie i autorze.
- `app/basket/page.tsx`, `app/order-history/page.tsx` - czytelne placeholdery.
- `app/product-list/page.tsx` - katalog produktów (Server Component), sortowanie
  `?sort=name|newest`, opcjonalne `?slow=1` (demo loading).
- `app/product-list/loading.tsx`, `app/product-list/error.tsx`, `app/not-found.tsx` -
  stany: ładowanie, awaria, nieznany adres.
- `app/api/products/route.ts` - rozszerzenie: read-only REST API.
- `lib/products/types.ts`, `validate.ts`, `seed.ts`, `core.ts`, `repository.ts`,
  `format.ts` - kontrakt danych, walidacja, deterministyczny generator,
  repozytorium (czyste + `server-only`).
- `data/products.json` - 100 wygenerowanych produktów.
- `lib/products/__tests__/*.test.ts` - 17 testów (`node --test`).

## 2. Jak uruchomić i co pokazać

1. `nvm use` (albo zainstaluj Node 24 LTS), `npm ci`.
2. `npm run lint` - 0 błędów (2 celowe ostrzeżenia `<img>`, patrz README).
3. `npm run test` - 17/17 testów, w tym test sortowania z remisami.
4. `npm run build` - pokaż tabelę tras (statyczne vs dynamiczne).
5. `npm run start`, otwórz `http://localhost:3000/` - pokaż `/`, `/product-list`
   (oba sortowania), `/basket`, `/order-history`, `/about`.
6. Wejdź na nieistniejący adres - pokaż własną stronę 404.
7. `curl http://localhost:3000/api/products?type=cpu` i
   `?type=nieznany` (400) - pokaż read-only API.
8. `http://localhost:3000/product-list?slow=1` - pokaż `loading.tsx` (najlepiej
   w `npm run dev`, gdzie opóźnienie 1.2 s jest wyraźnie widoczne).

## 3. Kryteria oceny / "Do wyjaśnienia" - krótkie odpowiedzi

Pełne odpowiedzi są w `README.md` (sekcja "Odpowiedzi na pytania Do
wyjaśnienia"). W skrócie:

- **Routing i layout** - jeden wspólny `layout.tsx`, routing plikowy App
  Routera, `Link` zamiast `<a>` dla nawigacji wewnętrznej.
- **Kontrakt i walidacja** - `lib/products/validate.ts`, pełne sprawdzenie
  pól (zakresy, Unicode, data, duplikaty id/code) - nie samo rzutowanie typu.
- **Serwer/klient** - `server-only` w `repository.ts`, strona katalogu to
  Server Component bez `fetch` do własnego API.
- **Pusty wynik / 404 / awaria** - trzy różne, celowo odróżnione stany (patrz
  wyżej), potwierdzone ręcznym testem (w tym kontrolowany `throw`).
- **Testy/build/odtwarzalność** - `npm run test`, `npm run build`,
  deterministyczny generator danych (stały seed), `.nvmrc`/`.node-version`.

## 4. Pięć prawdopodobnych pytań prowadzącego i odpowiedzi

1. **"Dlaczego katalog to Server Component, a nie Client Component z
   `useEffect`+`fetch`?"** - Bo dane są dostępne już na serwerze (plik JSON),
   więc nie ma powodu przesyłać ich do przeglądarki tylko po to, żeby
   przeglądarka odpytała serwer jeszcze raz. Server Component renderuje HTML
   od razu, bez dodatkowego round-tripu i bez JS do pobrania dla samej logiki
   pobierania danych.
2. **"Co się stanie, jeśli ktoś zaimportuje `repository.ts` w komponencie z
   `'use client'`?"** - Build/kompilacja padnie z błędem z pakietu
   `server-only` ("This module cannot be imported from a Client Component
   module"). To zamierzony, twardy błąd kompilacji, nie tylko konwencja.
3. **"Jak dokładnie działa sortowanie po nazwie i dlaczego akurat tak?"** -
   Klucz to `name.normalize("NFC").toLowerCase().normalize("NFC")` porównywany
   bajtowo przez `Buffer.compare` (UTF-8), nie przez `localeCompare`. To
   świadomy, techniczny porządek (nie językowy) - dlatego np. "Łącznik" ląduje
   po "Zeta", a nie zgodnie z polskim alfabetem. Remisy rozstrzyga rosnące id.
4. **"Dlaczego `/product-list` jest oznaczona jako dynamiczna (`ƒ`), a nie
   statyczna, w wyniku builda?"** - Bo czyta `searchParams` (parametr `sort`,
   opcjonalnie `slow`), a to jest Request-time API - Next.js automatycznie
   przełącza taką trasę na renderowanie na żądanie zamiast prerenderowania.
5. **"Co się stanie, jeśli usunę plik `error.tsx`?"** - Błąd w
   `product-list/page.tsx` zacznie bąbelkować do najbliższej granicy błędu w
   górę drzewa (czyli do głównego `error.tsx`/domyślnego ekranu błędu
   frameworka), zamiast zostać obsłużony lokalnie dla tego segmentu -
   użytkownik zobaczy mniej precyzyjny komunikat.

## 5. Prawdopodobne prośby "zmień to" na pokazie

1. **"Dodaj piątą kategorię produktu, np. 'psu' (zasilacz)."** - Dodać wartość
   do `ProductType`/`PRODUCT_TYPES` w `lib/products/types.ts`, dorzucić ją do
   `NAME_POOLS` w `seed.ts`, dodać etykietę w `TYPE_LABELS`
   (`product-list/page.tsx`) i ikonę SVG w `public/images/products/`,
   odświeżyć dane (`npm run generate-data`).
2. **"Zmień domyślne sortowanie na najnowsze."** - W
   `app/product-list/page.tsx` zmienić wartość domyślną `sort` z `"name"` na
   `"newest"` w linii `const sort: SortOrder = isSortOrder(sortParam) ?
   sortParam : "name";` (zamienić ostatni argument na `"newest"`); analogicznie
   wartość domyślna w `getProducts({ sort })` w API - tam już i tak brana jest
   z parametru.
3. **"Pokaż, jak wygląda błąd 500 na żywo."** - Dodać tymczasowo `throw new
   Error(...)` na początku `getProducts` w `lib/products/core.ts`, odświeżyć
   `/product-list` w `npm run dev`, pokazać ekran błędu i przycisk "Spróbuj
   ponownie" z `error.tsx`, potem usunąć wymuszony błąd.
