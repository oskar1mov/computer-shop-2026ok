# Lab 07 - ściąga do pokazania (trasy dynamiczne i filtry)

## 1. Co dodano i w których plikach

- `app/product-list/[id]/page.tsx` - szczegóły produktu (Server Component): `await params`,
  walidacja id, `notFound()`, `generateMetadata` (tytuł = nazwa produktu), link do katalogu.
  Rozszerzenie: `generateStaticParams` (id 1-6) + `dynamicParams = true`.
- `app/product-list/[id]/not-found.tsx` - widok braku produktu z linkiem do katalogu;
  `app/product-list/[id]/error.tsx` - widok awarii (bez szczegółów błędu, z `digest`).
- `app/product-list/(catalog)/page.tsx` - katalog z formularzem GET (kategoria, dostępność,
  sortowanie), komunikatem o pominiętym błędnym parametrze, pustym wynikiem i linkami
  do `/product-list/<id>`. `loading.tsx` i `error.tsx` katalogu przeniesione do tej samej
  grupy tras `(catalog)` - URL bez zmian, ale nie obejmują już strony szczegółów.
- `lib/products/params.ts` - `parseProductId`, `parseCatalogParams`, `toProductCriteria`
  (interpretacja URL oddzielona od repozytorium); `lib/products/details.ts` -
  `findProductByRawId` (walidacja -> repozytorium, wyjątek nie zamienia się w `null`).
- `lib/nav.ts` + `app/components/NavLink.tsx` - aktywna sekcja (`usePathname`,
  `aria-current`), mały komponent kliencki; `app/layout.tsx` używa `NavLink`.
- `lib/products/core.ts` - repozytorium JSON jako fabryka `createJsonProductRepository`
  (testy na własnym zestawie), `lib/products/sort-key.ts` - wspólny klucz nazwy z Lab 06,
  `lib/products/labels.ts`, `formatDateUtc` w `format.ts`, style w `app/globals.css`.
- Testy: `lib/products/__tests__/params.test.ts`, `details.test.ts`, rozszerzony
  `repository.test.ts`, `lib/__tests__/nav.test.ts` - razem **41 testów** (`node --test`).

## 2. Jak uruchomić i co pokazać prowadzącemu

```bash
npm ci
npm run lint      # 0 błędów, 3 celowe ostrzeżenia <img> (SVG, patrz README)
npm run test      # 41/41
npm run build     # w tabeli tras: ● /product-list/1,2,5,... (SSG), ƒ /product-list
npm run start     # http://localhost:3000
```

Scenariusze z Tabeli 6.1 (sprawdzone przeze mnie w `npm run start`, curl + headless Chrome):

| Scenariusz | Adres | Wynik |
|---|---|---|
| Produkt dostępny | `/product-list/4` | "Zeta", 300,00 zł, Dostępny (3 szt.), data `2026-01-04 10:00:00.000 UTC` |
| Produkt ze stanem zero | `/product-list/3` | "Beta", 200,00 zł, Niedostępny (0 szt.) - normalna strona |
| Błędne id | `/product-list/abc`, `12abc`, `0`, `-1`, `01`, `2147483648`, `9007199254740993` | HTTP 404, "Nie znaleziono produktu" + link do katalogu |
| Nieznane poprawne id | `/product-list/2147483647` | jw. |
| Filtry łącznie | `/product-list?type=gpu&stock=available&sort=newest` | 19 produktów, kontrolki: gpu / available / newest |
| Błędny parametr | `/product-list?type=gpu&type=cpu&sort=newest` | wszystkie kategorie, od najnowszych, komunikat o kategorii |
| Pusty i nieznany | `/product-list?type=&stock=xyz&sort=newest&foo=1` | type i stock domyślne + komunikat, sort zachowany, `foo` zignorowany |
| Aktywna sekcja | `/product-list`, `/product-list/3` | "Produkty" z `aria-current="page"` / `"true"`; `/product-listing` -> 404, nic nie aktywne |
| Awaria szczegółów / metadanych | (eksperyment, patrz niżej) | HTTP 500, "Nie udało się wczytać produktu", nie widok braku |

Do pokazania w przeglądarce (tego **nie sprawdziłem interaktywnie** - zrób przed zajęciami):
1. `/product-list` -> wybierz Karta graficzna + Dostępne + Najnowsze -> **Zastosuj** -> adres
   się zmienia. Skopiuj adres do nowej karty -> ten sam widok i kontrolki. F5 -> to samo.
2. Zmień tylko sortowanie -> pozostałe filtry zostają. **Wstecz** / **Dalej** -> filtry
   wracają (formularz GET = zwykła nawigacja, wpis w historii).
3. Kliknij produkt -> szczegóły -> **Wstecz** wraca do adresu z filtrami.
   Wejdź bezpośrednio na `/product-list/42` -> "Wróć do katalogu" działa bez historii.
4. Tab po nawigacji i formularzu -> widoczny fokus; "Produkty" wyróżnione bez najechania.
5. DevTools -> Network: wejście bezpośrednie = żądanie dokumentu (`text/html`);
   kliknięcie `Link` = żądanie z nagłówkiem `RSC: 1` (payload RSC, bez przeładowania).
   Dla `/product-list/abc` status dokumentu to **404** (u mnie: `curl -I` -> 404).
6. "Wyczyść filtry" -> `/product-list` (wartości domyślne).

**Pusty wynik:** w danych z Lab 06 każda kategoria ma produkty dostępne i niedostępne, więc
żadna kombinacja filtrów nie daje pustej listy. Pusty wynik jest sprawdzony testem
(`repository.test.ts`, własny zestaw danych); widok pustej listy jest w
`(catalog)/page.tsx`. **TODO:** zapytać prowadzącego, czy wystarczy test, czy dodać do
danych kombinację bez wyników (zmiana danych z Lab 06 - nie robiłem tego bez zgody).

**Kontrolowana awaria (wykonana i cofnięta):** tymczasowo w `[id]/page.tsx` repozytorium
rzucało wyjątek dla id 42 - (a) tylko w stronie, (b) tylko w `generateMetadata`.
Wynik w obu przypadkach: HTTP 500, widok `[id]/error.tsx` z identyfikatorem `digest`,
w HTML **brak** treści błędu (sprawdzone `grep`), w logu `next start`:
`⨯ Error: TEST-A: awaria repozytorium w stronie szczegółów ... digest: '3654819944'`.
Dla id z `generateStaticParams` (np. 1) ten sam wyjątek pojawia się **już w `next build`**
(`Error occurred prerendering page "/product-list/1"`) i przerywa kompilację - to faza
build, nie faza żądania. Po teście kod przywrócony (`grep TEST- app lib` -> 0).

## 3. Odpowiedzi "Do wyjaśnienia"

**Błędny format id vs brak produktu vs awaria.** Błędny format (`abc`, `01`, `2147483648`)
odrzucamy przed odczytem - repozytorium nie jest pytane, wynik: `notFound()`. Brak produktu
to poprawne id, dla którego repozytorium zwróciło `null` - też `notFound()`. Awaria to
wyjątek / odrzucona Promise repozytorium - nie łapiemy jej, trafia do `error.tsx` (500).
Użytkownik widzi wtedy "spróbuj ponownie", a nie fałszywe "nie ma takiego produktu".

**Dlaczego `[id]` nie oznacza renderowania zawsze przy żądaniu?** Folder `[id]` tylko
deklaruje segment dynamiczny. Jeżeli strona ma `generateStaticParams`, Next.js
prerenderuje podane ścieżki przy `next build` (u nas ● 1-6), a inne poprawne id może
wyrenderować przy pierwszym żądaniu i zbuforować (`x-nextjs-cache: MISS`, potem `HIT`).
Sposób renderowania zależy od użytych API (params, searchParams, connection, cache), nie od
nawiasów w nazwie folderu.

**Gdzie wykonują się odczyt danych i walidacja?** Na serwerze: w Server Component
(`page.tsx`, `generateMetadata`) przez moduł `repository.ts` z `server-only`. Walidacja
(`params.ts`) to czyste funkcje wywoływane w tych samych komponentach serwerowych.

**Dlaczego walidujemy adres mimo kontrolek?** Adres można wpisać ręcznie, wkleić,
zmodyfikować, wysłać przez bota albo stary link. Kontrolki ograniczają tylko UI, a serwer
dostaje dowolny tekst - granica zaufania jest na serwerze.

**Ten sam klucz dwa razy?** Next.js podaje wtedy tablicę (`type: ["gpu", "cpu"]`).
Traktujemy to jako błędne ustawienie: wartość domyślna + komunikat, pozostałe parametry
zostają (test `params.test.ts`).

**Dlaczego filtr w `useState` nie odtwarza widoku z linku?** Stan React żyje tylko w danej
karcie przeglądarki; nie ma go w adresie, więc nowa karta, odświeżenie albo inna osoba
dostaje stan początkowy. U nas jedynym źródłem stanu jest URL.

**Link vs pełne przeładowanie.** `Link` robi nawigację po stronie klienta: pobiera payload
RSC tylko zmienionych segmentów, zostawia układ (nagłówek, stan komponentów klienckich),
robi prefetch i zapisuje wpis w historii. Pełne przeładowanie pobiera cały dokument HTML,
JS i CSS od nowa i traci stan po stronie klienta.

**Dlaczego komponent z `use client` dostaje początkowy HTML z serwera?** `use client`
oznacza granicę bundla, a nie "tylko przeglądarka": przy pierwszym żądaniu komponent jest
renderowany do HTML na serwerze (SSR), potem hydratowany. `NavLink` dostaje `usePathname()`
już na serwerze, więc wyróżnienie jest w HTML przed uruchomieniem JS.

**Czy wyróżnienie sekcji wymaga pobrania katalogu?** Nie. `NavLink` potrzebuje tylko
ścieżki (`usePathname`) i `href`. Katalog i repozytorium zostają na serwerze; do bundla
klienta trafia tylko `NavLink` i `lib/nav.ts`.

## 4. Prawdopodobne pytania prowadzącego

1. *Dlaczego regex, a nie `parseInt`?* - `parseInt("12abc")` = 12, a `parseInt("01")` = 1.
   Regex `^[1-9][0-9]*$` sprawdza cały tekst, potem `Number.isSafeInteger` i zakres
   1..2147483647 (kontrakt Lab 06, int32 w bazie w Lab 08).
2. *Czemu formularz GET, a nie `useRouter`?* - Najprostszy: działa bez JS, każde
   zatwierdzenie to `push` w historii (Wstecz/Dalej), nie potrzeba `useSearchParams`
   ani `Suspense`. `key` formularza wymusza zgodność kontrolek z URL po Wstecz.
   `replace` nie jest używany - świadomie zatwierdzone filtry mają być w historii.
3. *Dlaczego grupa `(catalog)`?* - `loading.tsx` w `app/product-list/` obejmował też
   `[id]` (granica `Suspense`), więc widok braku produktu był renderowany dopiero na
   kliencie po fallbacku "Wczytywanie katalogu...". Grupa tras ogranicza loading/error
   katalogu do samej listy, adresy się nie zmieniają.
4. *Kod HTTP dla braku produktu?* - U mnie 404 (sprawdzone `curl`). Przy streamingu
   (gdy wcześniej wysłano nagłówki, np. przez `loading.tsx`) byłby 200 + `noindex`;
   wtedy o braku informuje widok, nie kod.
5. *Jak testujesz awarię?* - `details.test.ts`: atrapa repozytorium rzuca błąd ->
   `assert.rejects`, wyjątek ten sam obiekt, nie `null`. Plus ręczny eksperyment w
   produkcji (strona i `generateMetadata` osobno) - opis wyżej.

## 5. Prawdopodobne prośby "zmień to"

1. **Dodaj sortowanie po cenie** (`sort=price`): w `types.ts` `SortOrder` + `"price"`;
   w `params.ts` dodaj do `SORT_VALUES`; w `core.ts` w `sortProducts` gałąź
   `a.price - b.price || a.id - b.id`; w `(catalog)/page.tsx` nowa `<option>`;
   test w `params.test.ts` i `repository.test.ts`.
2. **Zmień zakres prerenderowania** (np. id 1-10): w `[id]/page.tsx` w
   `generateStaticParams` zmień filtr `product.id <= 6`; `npm run build` pokaże nowe ●.
   Albo `dynamicParams = false` -> id spoza listy dają 404 bez renderowania.
3. **Komunikat o błędnym parametrze ma podawać wartość** - w `parseCatalogParams` zamiast
   samej nazwy zwracaj `{ name, value }` i wyświetl ją w `.notice` (escapowanie robi React).
