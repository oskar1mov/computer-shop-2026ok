import Link from "next/link";

// Widok braku produktu: zły format id, id spoza zakresu albo nieznane poprawne id.
// Uwaga: przy streamingu (loading.tsx segmentu) kod HTTP może pozostać 200 -
// o "braku" informuje ten widok i <meta name="robots" content="noindex">.
export default function ProductNotFound() {
  return (
    <div className="placeholder">
      <h1>Nie znaleziono produktu</h1>
      <p>Produkt o podanym identyfikatorze nie istnieje albo adres jest niepoprawny.</p>
      <p>
        <Link href="/product-list">Wróć do katalogu produktów</Link>
      </p>
    </div>
  );
}
