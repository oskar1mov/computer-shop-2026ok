# Lab 09 - ściąga na zaliczenie

## Odpowiedzi: pkt 3 (OAuth)

**Co potwierdza dostawca OAuth, a co musi sprawdzić sklep?** GitHub potwierdza, że osoba
kontroluje dane konto, i przekazuje jego identyfikator, profil i e-mail. Sklep musi sam
sprawdzić sesję przy każdym żądaniu i to, czy zasób należy do tego użytkownika.

**Identyfikator GitHub, ID użytkownika, token sesji.** `account.accountId` to numer konta w
GitHubie. `user.id` to nasz identyfikator użytkownika (do niego wskazuje `Cart.userId`).
`session.token` to tajny, czasowy klucz jednej sesji (w podpisanym cookie HttpOnly).

**Dlaczego poprawny callback nie wystarcza?** Callback tylko zakłada sesję. Nie mówi nic o
późniejszych żądaniach (sesja mogła wygasnąć lub zostać unieważniona) ani o tym, czy
wskazana pozycja koszyka należy do pytającego.

## Odpowiedzi: pkt 5 (model koszyka)

**Dlaczego limit ilości w koszyku nie zapewnia dostępności przy zakupie?** Sprawdzenie dotyczy
chwili zapisu. Koszyk nie rezerwuje towaru i nie zmniejsza `Product.amount`; inni mogą kupić
te same sztuki, a stan może się zmienić. Gwarancję daje dopiero transakcja checkoutu z
warunkowym zmniejszeniem stanu.

**Co wymusza unikalna para kluczy i dlaczego nie zastępuje kontroli właściciela?**
`(cartId, productId)` - produkt występuje w koszyku najwyżej raz, także przy równoległych
żądaniach. Mówi o spójności danych, nie o tym, kto pyta: pozycja B jest poprawna dla bazy,
więc bez warunku `cart.userId = <z sesji>` A mógłby ją zmienić.

**Dlaczego cena z przeglądarki nie jest wiarygodna?** Użytkownik kontroluje całe żądanie
(DevTools, curl). Cenę czytamy z `Product` na serwerze; formularz z polem `price` jest odrzucany.

## Odpowiedzi: pkt 6 (sesja i dostęp)

**Dlaczego `use server` nie oznacza autoryzacji?** Dyrektywa tylko udostępnia funkcję jako
endpoint wywoływany z klienta (POST). Nie sprawdza, kto wywołuje ani czyje są dane.

**Jak wywołać akcję mimo ukrytego przycisku?** ID akcji i pola są w HTML / bundlu; wystarczy
powtórzyć żądanie POST (DevTools "Copy as cURL", własny skrypt) i zmienić wartości. Robi to
`tests/e2e/server-actions.test.ts`.

**Co się stanie przy podmianie `itemId` na cudzy?** Zapytanie ma warunek
`{ id: itemId, cart: { userId } }`, więc nie trafia w żaden wiersz. Odpowiedź: „Nie ma takiej
pozycji w Twoim koszyku.” - taka sama jak dla ID, które nie istnieje. Dane B bez zmian.

## Decyzje do uzasadnienia

- Sesje w PostgreSQL, `cookieCache` wyłączony: unieważnienie działa natychmiast, kosztem
  zapytania przy każdym żądaniu.
- Właściciel tylko z sesji: `lib/cart/data.ts:11`. Żadna akcja nie przyjmuje ID właściciela.
- Własność sprawdzana w tym samym zapytaniu co mutacja (bez luki "sprawdź, potem zmień").
- Blokada wiersza koszyka: operacje jednego koszyka z wielu urządzeń wykonują się po kolei.
  Blokada przycisku w przeglądarce nie chroni przed drugą kartą ani curlem.
- Bez `proxy.ts`: kontrola jest w funkcjach odczytu i mutacji.

## Scenariusz demo (Tabela 8.1)

Przygotowanie:

```bash
docker compose up -d --wait
npx --no-install prisma migrate deploy
npm run build && npm run start        # http://localhost:3000
```

Dwa profile przeglądarki z dwoma różnymi kontami GitHub: A i B.

| Scenariusz | Co zrobić | Oczekiwane |
|---|---|---|
| Logowanie i pusty koszyk | „Zaloguj przez GitHub” -> `/basket` | nazwa w nagłówku, pusty koszyk |
| Dodanie, ilość, usunięcie | dodać produkt 2×, zmienić ilość, usunąć inny | jedna pozycja na produkt, suma z cen serwera |
| Błędne dane | ilość `0`, `-1`, `1.5`, `100`, ponad stan | komunikat przy polu, koszyk bez zmian |
| A i dane B | patrz niżej | odmowa, koszyk B bez zmian |
| Brak i koniec sesji | w A otworzyć 2 karty, w jednej „Wyloguj”, w drugiej „Zmień” | „Zaloguj się, aby korzystać z koszyka.” |
| Trwałość | zatrzymać i uruchomić `npm run start`; `docker compose stop/start postgres`; zalogować ponownie | koszyk wrócił |
| Awaria | `docker compose stop postgres`, odświeżyć `/basket`, potem `start` | bezpieczny błąd, nie pusty koszyk |
| SQL i równoległość | `npm run test:integration` | CHECK odrzuca 0 i 100; +2 / jedno powodzenie |
| Rozszerzenie | to samo konto w dwóch profilach: „Wyloguj”, potem „Wyloguj wszystkie urządzenia” | najpierw drugi profil działa, potem dostaje odmowę |

### A próbuje ruszyć pozycję B (przeglądarka)

1. B dodaje produkt. W terminalu: `npm run demo:cart -- --pokaz` - zanotować `itemId` B.
2. A na `/basket` (musi mieć choć jedną pozycję): DevTools -> Elements, w formularzu „Zmień”
   podmienić `value` ukrytego pola `itemId` na `itemId` B, wpisać ilość, kliknąć „Zmień”.
3. Komunikat „Nie ma takiej pozycji w Twoim koszyku.”. To samo dla „Usuń”.
4. Ponownie `npm run demo:cart -- --pokaz` - koszyk B bez zmian.

Bez przeglądarki i bez kont GitHub: `npm run demo:cart` (baza `shop_test`).
