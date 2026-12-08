import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCartButton from "@/app/components/AddToCartButton";
import { connection } from "next/server";
import { productRepository } from "@/lib/products/repository";
import { formatDateUtc, formatPriceZl } from "@/lib/products/format";
import { TYPE_LABELS } from "@/lib/products/labels";
import { findProductByRawId } from "@/lib/products/details";

type Props = { params: Promise<{ id: string }> };

// Lab 08: szczegóły i metadane czytają aktualne dane z bazy przy każdym żądaniu
// (await connection()). Usunięto generateStaticParams/dynamicParams z rozszerzenia
// Lab 07 - prerenderowana lub zbuforowana strona pokazywałaby nieaktualny stan magazynowy.

// Wspólna ścieżka odczytu dla strony i metadanych: walidacja -> repozytorium -> notFound().
// Wyjątek repozytorium (awaria) NIE jest łapany - ma trafić do granicy błędu, a nie
// udawać brak produktu.
async function loadProduct(params: Props["params"]) {
  await connection(); // renderowanie przy żądaniu, przed odczytem bazy
  const { id: rawId } = await params;
  // null: zły format/zakres (repozytorium nie jest pytane) albo nieznane id.
  const product = await findProductByRawId(rawId, productRepository);
  if (product === null) notFound();
  return product;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection(); // metadane też z aktualnych danych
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

      <AddToCartButton productId={product.id} productName={product.name} available={available} />
    </article>
  );
}
