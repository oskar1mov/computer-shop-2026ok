import type { Metadata } from "next";
import Link from "next/link";
import AddToCartButton from "@/app/components/AddToCartButton";
import { connection } from "next/server";
import { productRepository } from "@/lib/products/repository";
import { formatPriceZl } from "@/lib/products/format";
import { PARAM_LABELS, TYPE_LABELS } from "@/lib/products/labels";
import {
  parseCatalogParams,
  toProductCriteria,
  type RawSearchParams,
} from "@/lib/products/params";

export const metadata: Metadata = {
  title: "Produkty",
};

export default async function ProductListPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  // Lab 08: odczyt aktualnych danych z bazy przy każdym żądaniu (bez buforowania).
  await connection();
  // searchParams to zwykły obiekt (string | string[] | undefined), nie URLSearchParams.
  const raw = await searchParams;
  const { params, invalid } = parseCatalogParams(raw);

  // Rozszerzenie "loading/Suspense" z Lab 06 (demo na żądanie, ?slow=1).
  if (raw.slow !== undefined) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }

  // Do repozytorium trafiają zwalidowane, typowane kryteria - nie surowy obiekt z adresu.
  const products = await productRepository.getProducts(toProductCriteria(params));

  return (
    <div>
      <h1>Katalog produktów</h1>

      {invalid.length > 0 && (
        <p className="notice" role="status">
          Pominięto błędne ustawienie{" "}
          {invalid.map((name) => PARAM_LABELS[name]).join(", ")} - użyto wartości domyślnej.
        </p>
      )}

      {/* Formularz GET: adres jest źródłem stanu. Zatwierdzenie robi zwykłą nawigację
          (push w historii), więc Wstecz/Dalej przywracają poprzednie filtry. Klucz `key`
          wymusza ponowne zamontowanie formularza po zmianie adresu, żeby kontrolki
          (defaultValue) zawsze odpowiadały aktualnemu URL, także po Wstecz. */}
      <form
        key={`${params.type}-${params.stock}-${params.sort}`}
        method="get"
        action="/product-list"
        className="product-filters"
        aria-label="Filtry katalogu"
      >
        <div className="field">
          <label htmlFor="filter-type">Kategoria</label>
          <select id="filter-type" name="type" defaultValue={params.type}>
            <option value="all">Wszystkie</option>
            <option value="cpu">{TYPE_LABELS.cpu}</option>
            <option value="gpu">{TYPE_LABELS.gpu}</option>
            <option value="ram">{TYPE_LABELS.ram}</option>
            <option value="disk">{TYPE_LABELS.disk}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="filter-stock">Dostępność</label>
          <select id="filter-stock" name="stock" defaultValue={params.stock}>
            <option value="all">Wszystkie</option>
            <option value="available">Dostępne</option>
            <option value="unavailable">Niedostępne</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="filter-sort">Sortowanie</label>
          <select id="filter-sort" name="sort" defaultValue={params.sort}>
            <option value="name">Nazwa (A-Z)</option>
            <option value="newest">Najnowsze</option>
          </select>
        </div>
        <div className="actions">
          <button type="submit">Zastosuj</button>
          <Link href="/product-list" className="clear-filters">
            Wyczyść filtry
          </Link>
        </div>
      </form>

      <p className="result-count">
        Znaleziono produktów: <strong>{products.length}</strong>
      </p>

      {products.length === 0 ? (
        <div className="empty">
          <p>Brak produktów spełniających kryteria.</p>
          <p>
            <Link href="/product-list">Wyczyść filtry i pokaż cały katalog</Link>
          </p>
        </div>
      ) : (
        <ul className="product-grid">
          {products.map((product) => (
            <li className="product-card" key={product.id}>
              <Link href={`/product-list/${product.id}`} className="product-link">
                {/* next/image odmawia optymalizacji SVG bez dangerouslyAllowSVG (patrz README,
                    Lab 06) - dla lokalnych placeholderów SVG zostaje zwykły <img>. */}
                <img
                  src={product.image}
                  alt=""
                  width={120}
                  height={120}
                  className="product-image"
                />
                <p className="product-type">{TYPE_LABELS[product.type]}</p>
                <h2>{product.name}</h2>
              </Link>
              <p className="product-price">{formatPriceZl(product.price)}</p>
              <p
                className={`product-stock ${product.amount > 0 ? "available" : "unavailable"}`}
              >
                {product.amount > 0 ? `Dostępny (${product.amount} szt.)` : "Niedostępny"}
              </p>
              <AddToCartButton
                productId={product.id}
                productName={product.name}
                available={product.amount > 0}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
