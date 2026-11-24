import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { productRepository } from "@/lib/products/repository";
import { formatDateUtc, formatPriceZl } from "@/lib/products/format";
import { TYPE_LABELS } from "@/lib/products/labels";
import { findProductByRawId } from "@/lib/products/details";

type Props = { params: Promise<{ id: string }> };

// Rozszerzenie Lab 07 "Prerenderowanie szczegółów": przy `next build` powstają
// statyczne strony dla rekordów testowych id 1-6 (fixture z Lab 06). Pozostałe
// poprawne id renderują się przy pierwszym żądaniu (dynamicParams = true), a nieznane
// trafiają do notFound(). Patrz docs/lab-07.md. W Lab 08 (baza danych) ta konfiguracja
// zostanie usunięta, bo szczegóły mają zawsze odczytywać aktualne dane.
export const dynamicParams = true;

export async function generateStaticParams(): Promise<{ id: string }[]> {
  const products = await productRepository.getProducts({ sort: "name" });
  return products
    .filter((product) => product.id <= 6)
    .map((product) => ({ id: String(product.id) }));
}

// Wspólna ścieżka odczytu dla strony i metadanych: walidacja -> repozytorium -> notFound().
// Wyjątek repozytorium (awaria) NIE jest łapany - ma trafić do granicy błędu, a nie
// udawać brak produktu.
async function loadProduct(params: Props["params"]) {
  const { id: rawId } = await params;
  // null: zły format/zakres (repozytorium nie jest pytane) albo nieznane id.
  const product = await findProductByRawId(rawId, productRepository);
  if (product === null) notFound();
  return product;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: rawId } = await params;
  // Brak produktu w metadanych nie wywołuje notFound(): o 404 decyduje strona.
  // (notFound() rzucone z generateMetadata omija granicę not-found.tsx tego segmentu
  // i widok braku produktu nie trafiłby do HTML z serwera - patrz docs/lab-07.md.)
  // Awaria repozytorium nadal NIE jest łapana - przechodzi jako błąd.
  const product = await findProductByRawId(rawId, productRepository);
  if (product === null) return { title: "Nie znaleziono produktu" };
  return {
    title: product.name,
    description: product.description || `Szczegóły produktu ${product.code}`,
  };
}

export default async function ProductDetailsPage({ params }: Props) {
  const product = await loadProduct(params);
  const available = product.amount > 0;

  return (
    <article className="product-details">
      <p>
        <Link href="/product-list">&larr; Wróć do katalogu</Link>
      </p>

      <h1>{product.name}</h1>

      <div className="product-details-body">
        {/* SVG z public/ - zwykły <img> z wymiarami, jak w Lab 06 (bez dangerouslyAllowSVG). */}
        <img
          src={product.image}
          alt={`Ilustracja kategorii: ${TYPE_LABELS[product.type]}`}
          width={240}
          height={240}
          className="product-details-image"
        />

        <dl>
          <dt>Kod</dt>
          <dd>
            <code>{product.code}</code>
          </dd>
          <dt>Kategoria</dt>
          <dd>{TYPE_LABELS[product.type]}</dd>
          <dt>Cena</dt>
          <dd className="product-price">{formatPriceZl(product.price)}</dd>
          <dt>Stan magazynowy</dt>
          <dd className={`product-stock ${available ? "available" : "unavailable"}`}>
            {available ? `Dostępny (${product.amount} szt.)` : "Niedostępny (0 szt.)"}
          </dd>
          <dt>Data</dt>
          <dd>
            <time dateTime={product.date}>{formatDateUtc(product.date)}</time>
          </dd>
          <dt>Opis</dt>
          <dd>{product.description || "Brak opisu."}</dd>
        </dl>
      </div>
    </article>
  );
}
