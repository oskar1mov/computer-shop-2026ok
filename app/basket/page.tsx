import type { Metadata } from "next";
import Link from "next/link";
import { getMyCart } from "@/lib/cart/data";
import { formatPriceZl } from "@/lib/products/format";
import { RevokeSessionsButtons, SignInButton } from "@/app/components/AuthButtons";
import CartItemControls from "./CartItemControls";

export const metadata: Metadata = {
  title: "Koszyk",
};

// Widok prywatny: odczyt sesji (headers) wymusza renderowanie przy każdym żądaniu.
// Awaria bazy rzuca wyjątek (granica error.tsx) - nie udaje pustego koszyka.
export default async function BasketPage() {
  const cart = await getMyCart();

  if (cart === null) {
    return (
      <div className="placeholder">
        <h1>Koszyk</h1>
        <p>Zaloguj się, aby zobaczyć swój koszyk.</p>
        <SignInButton />
      </div>
    );
  }

  return (
    <div>
      <h1>Koszyk</h1>

      {cart.items.length === 0 ? (
        <div className="empty">
          <p>Twój koszyk jest pusty.</p>
          <p>
            <Link href="/product-list">Przejdź do katalogu</Link>
          </p>
        </div>
      ) : (
        <ul className="cart-list">
          {cart.items.map((line) => (
            <li key={line.itemId} className="cart-line">
              <img src={line.image} alt="" width={64} height={64} />
              <div>
                <h2>
                  <Link href={`/product-list/${line.productId}`}>{line.name}</Link>
                </h2>
                <p>
                  Cena: {formatPriceZl(line.unitPrice)} &times; {line.quantity} ={" "}
                  <strong>{formatPriceZl(line.lineTotal)}</strong>
                </p>
                {line.issue === "unavailable" && (
                  <p className="notice">Produkt jest niedostępny. Usuń pozycję.</p>
                )}
                {line.issue === "over_stock" && (
                  <p className="notice">
                    Dostępne tylko {line.stock} szt. Zmniejsz ilość lub usuń pozycję.
                  </p>
                )}
                <CartItemControls
                  itemId={line.itemId}
                  productName={line.name}
                  quantity={line.quantity}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="cart-total">
        Sztuk: {cart.totalQuantity}. Suma: <strong>{formatPriceZl(cart.total)}</strong>
      </p>
      <p className="result-count">Koszyk nie rezerwuje towaru. Składanie zamówień: brak implementacji.</p>

      <section className="sessions" aria-labelledby="sessions-title">
        <h2 id="sessions-title">Twoje sesje</h2>
        <p>Przycisk „Wyloguj” u góry kończy tylko sesję w tej przeglądarce.</p>
        <RevokeSessionsButtons />
      </section>
    </div>
  );
}
